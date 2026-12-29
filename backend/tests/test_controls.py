from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlsplit

import httpx
import respx
from cryptography.fernet import Fernet
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from test_authentication import csrf, setup

from app.core.config import Settings, get_settings
from app.core.time import utc_now
from app.database.models import CalendarDisplay, HouseholdMembership, TodoistConnection, User
from app.main import app
from app.providers.todoist import Credentials
from app.services.calendar import calendar_window
from app.services.todoist import save

DISPLAY = "/api/v1/calendar/display"
TODO = "/api/v1/todoist"
API = "https://api.todoist.com"


def test_month_window_includes_full_weeks_and_berlin_midnight() -> None:
    start, end = calendar_window(datetime(2026, 12, 31, 23, 5, tzinfo=UTC), "Europe/Berlin")
    assert start.isoformat() == "2026-12-26T00:00:00+01:00"
    assert end.isoformat() == "2027-04-07T00:00:00+02:00"


async def test_display_view_persists_but_date_resets_overnight(
    client: AsyncClient, session: AsyncSession
) -> None:
    assert (await client.get(DISPLAY)).status_code == 401
    await setup(client)
    assert (await client.get(DISPLAY)).json() == {"view": "day", "anchor": None}
    choice = {"view": "week", "anchor": (utc_now() + timedelta(days=5)).date().isoformat()}
    assert (await client.put(DISPLAY, json=choice)).status_code == 403
    headers = {"X-CSRF-Token": await csrf(client)}
    assert (await client.put(DISPLAY, json=choice, headers=headers)).status_code == 200
    assert (await client.get(DISPLAY)).json() == choice
    for invalid in [{"view": "settings"}, {"anchor": "2039-01-01"}]:
        assert (await client.put(DISPLAY, json=invalid, headers=headers)).status_code == 422
    record = (await session.scalars(select(CalendarDisplay))).one()
    record.updated_at = utc_now() - timedelta(days=2)
    await session.commit()
    assert (await client.get(DISPLAY)).json() == {"view": "week", "anchor": None}


async def test_todoist_oauth_sharing_and_task_access(
    client: AsyncClient, session: AsyncSession
) -> None:
    settings = Settings(
        todoist_encryption_key=Fernet.generate_key().decode(),
        auth_allowed_origins="http://localhost:8081,http://192.168.1.1",
    )
    app.dependency_overrides[get_settings] = lambda: settings
    assert (await client.get(TODO)).status_code == 401
    await setup(client)
    headers = {"Origin": "http://localhost:8081", "X-CSRF-Token": await csrf(client)}
    assert (
        await client.post(TODO + "/start", headers={"Origin": "http://localhost:8081"})
    ).status_code == 403
    assert (
        await client.post(TODO + "/start", headers={**headers, "Origin": "http://192.168.1.1"})
    ).status_code == 400
    with respx.mock(assert_all_called=True) as mock:
        mock.post(API + "/oauth/register").respond(
            201, json={"client_id": "demo", "client_secret": "private"}
        )
        exchange = mock.post(API + "/oauth/access_token").respond(
            200,
            json={
                "access_token": "sensitive",
                "refresh_token": "refresh-private",
                "scope": "data:read_write",
                "expires_in": 30,
            },
        )
        result = await client.post(TODO + "/start", headers=headers)
        assert result.status_code == 200, result.text
        assert "private" not in result.text
        query = parse_qs(urlsplit(result.json()["url"]).query)
        assert query["redirect_uri"] == ["http://localhost:8081/settings/tasks"]
        assert query["code_challenge_method"] == ["S256"]
        payload = {"code": "one-time", "state": query["state"][0]}
        invalid = await client.post(
            TODO + "/finish", json={**payload, "state": "invalid"}, headers=headers
        )
        assert invalid.status_code == 400
        assert not exchange.called
        assert (
            await client.post(TODO + "/finish", json=payload, headers=headers)
        ).status_code == 204
        assert (
            await client.post(TODO + "/finish", json=payload, headers=headers)
        ).status_code == 400
        record = (await session.scalars(select(TodoistConnection))).one()
        assert "sensitive" not in record.credentials
        assert "refresh-private" not in record.credentials
        before = await client.get(TODO)
        assert before.json()["connected"] and not before.json()["tasks"]
        assert before.json()["project"] is None
        assert "sensitive" not in before.text
        mock.get(API + "/api/v1/projects").respond(
            200, json={"results": [{"id": "home", "name": "Küche"}]}
        )
        assert (await client.get(TODO + "/projects")).json() == [{"id": "home", "name": "Küche"}]
        assert b"grant_type=refresh_token" in exchange.calls.last.request.content
        assert (
            await client.put(TODO + "/project", json={"project": "other"}, headers=headers)
        ).status_code == 404
        assert (
            await client.put(TODO + "/project", json={"project": "home"}, headers=headers)
        ).status_code == 204
        mock.get(API + "/api/v1/tasks", params={"project_id": "home"}).mock(
            side_effect=[
                httpx.Response(
                    200,
                    json={
                        "next_cursor": "2",
                        "results": [
                            {"id": "a", "content": "Brot", "project_id": "home"},
                            {"id": "x", "content": "Privat", "project_id": "work"},
                        ],
                    },
                ),
                httpx.Response(
                    200,
                    json={
                        "next_cursor": None,
                        "results": [{"id": "b", "content": "Bad", "project_id": "home"}],
                    },
                ),
            ]
        )
        result = await client.get(TODO)
        assert [t["title"] for t in result.json()["tasks"]] == ["Brot", "Bad"]
        assert all(t["editable"] for t in result.json()["tasks"])
        assert "Privat" not in result.text
        mock.get(API + "/api/v1/tasks/x").respond(200, json={"id": "x", "project_id": "work"})
        assert (await client.post(TODO + "/tasks/x/close", headers=headers)).status_code == 502
        mock.get(API + "/api/v1/tasks/a").respond(200, json={"id": "a", "project_id": "home"})
        mock.post(API + "/api/v1/tasks/a/close").respond(204)
        assert (await client.post(TODO + "/tasks/a/close", headers=headers)).status_code == 204
        mock.post(API + "/api/v1/tasks", json={"content": "Müll", "project_id": "home"}).respond(
            200, json={"id": "new"}
        )
        assert (
            await client.post(TODO + "/tasks", json={"title": "Müll"}, headers=headers)
        ).status_code == 204
        assert (
            await client.put(TODO + "/project", json={"project": None}, headers=headers)
        ).status_code == 204
        assert not (await client.get(TODO)).json()["tasks"]
        assert (await client.delete(TODO, headers=headers)).status_code == 204
        assert not (await client.get(TODO)).json()["connected"]


async def test_only_member_owns_their_connection_and_reset_disconnects(
    client: AsyncClient, session: AsyncSession
) -> None:
    settings = Settings(todoist_encryption_key=Fernet.generate_key().decode())
    app.dependency_overrides[get_settings] = lambda: settings
    await setup(client)
    headers = {"X-CSRF-Token": await csrf(client)}
    password = "temporary testing password"
    created = await client.post(
        "/api/v1/admin/users",
        headers=headers,
        json={
            "displayName": "Jessica",
            "username": "jessica",
            "role": "member",
            "isActive": True,
            "password": password,
            "passwordConfirmation": password,
        },
    )
    member_id = created.json()["id"]
    member = (
        await session.scalars(
            select(HouseholdMembership).where(HouseholdMembership.user_id == member_id)
        )
    ).one()
    user = await session.get(User, member_id)
    assert user is not None
    user.must_change_password = False
    link = TodoistConnection(membership_id=member.id, project_id="home", project_name="Küche")
    await save(
        session,
        settings,
        link,
        Credentials(
            client_id="demo",
            client_secret="private",
            redirect_uri="http://localhost:8081/settings/tasks",
            access_token="sensitive",
            writable=True,
            expires=utc_now().timestamp() + 3600,
        ),
    )
    with respx.mock() as mock:
        mock.get(API + "/api/v1/tasks", params={"project_id": "home"}).respond(
            200,
            json={"results": [{"id": "a", "content": "Gemüse schneiden", "project_id": "home"}]},
        )
        other = (await client.get(TODO)).json()
        assert other["project"] is None and not other["connected"]
        assert other["tasks"] == [
            {"id": "a", "title": "Gemüse schneiden", "owner": "Jessica", "editable": False}
        ]
        assert (await client.get(TODO + "/projects")).status_code == 502
        assert (await client.post(TODO + "/tasks/a/close", headers=headers)).status_code == 502
        assert (await client.delete(TODO, headers=headers)).status_code == 204
        assert (await client.get(TODO)).json()["tasks"] == other["tasks"]
        reset = await client.post(
            f"/api/v1/admin/users/{member_id}/reset-password",
            headers=headers,
            json={"password": password, "passwordConfirmation": password},
        )
        assert reset.status_code == 200
        assert not (await client.get(TODO)).json()["tasks"]
        assert await session.get(TodoistConnection, member.id) is None
