"""Todoist API v1 and OAuth. Never return raw provider responses to dashboard clients."""

import secrets
from base64 import urlsafe_b64encode
from hashlib import sha256
from time import time
from typing import Any
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel

API = "https://api.todoist.com"
SCOPE = "data:read_write"


class TodoistError(Exception):
    pass


class Credentials(BaseModel):
    client_id: str
    client_secret: str
    redirect_uri: str
    session: str = ""
    state: str = ""
    verifier: str = ""
    pending_until: float = 0
    access_token: str = ""
    refresh_token: str = ""
    expires: float = 0
    writable: bool = False


class Project(BaseModel):
    id: str
    name: str


class RemoteTask(BaseModel):
    id: str
    title: str


async def call(method: str, path: str, token: str = "", **kwargs: Any) -> dict[str, Any]:
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.request(method, API + path, headers=headers, **kwargs)
            response.raise_for_status()
            if response.status_code == 204:
                return {}
            result = response.json()
            if isinstance(result, dict):
                return result
    except (httpx.HTTPError, ValueError):
        pass
    raise TodoistError("Todoist antwortet nicht oder der Zugriff fehlt.")


def required(data: dict[str, Any], key: str) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not value:
        raise TodoistError("Unvollständige Antwort von Todoist.")
    return value


async def register(redirect: str) -> Credentials:
    result = await call(
        "POST",
        "/oauth/register",
        json={
            "client_name": "Kitchen Dashboard",
            "redirect_uris": [redirect],
            "scope": SCOPE,
            "grant_types": ["authorization_code", "refresh_token"],
            "response_types": ["code"],
            "token_endpoint_auth_method": "client_secret_post",
        },
    )
    return Credentials(
        client_id=required(result, "client_id"),
        client_secret=required(result, "client_secret"),
        redirect_uri=redirect,
    )


def authorize(credentials: Credentials, session: str) -> str:
    credentials.state = secrets.token_urlsafe(32)
    credentials.verifier = secrets.token_urlsafe(48)
    credentials.session = session
    credentials.pending_until = time() + 600
    challenge = (
        urlsafe_b64encode(sha256(credentials.verifier.encode()).digest()).decode().rstrip("=")
    )
    return "https://app.todoist.com/oauth/authorize?" + urlencode(
        {
            "client_id": credentials.client_id,
            "redirect_uri": credentials.redirect_uri,
            "response_type": "code",
            "scope": SCOPE,
            "state": credentials.state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
    )


async def exchange(credentials: Credentials, code: str | None = None) -> None:
    if code:
        grant = {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": credentials.redirect_uri,
            "code_verifier": credentials.verifier,
        }
    elif credentials.refresh_token:
        grant = {"grant_type": "refresh_token", "refresh_token": credentials.refresh_token}
    else:
        raise TodoistError("Bitte Todoist erneut verbinden.")
    result = await call(
        "POST",
        "/oauth/access_token",
        data={
            "client_id": credentials.client_id,
            "client_secret": credentials.client_secret,
            **grant,
        },
    )
    credentials.access_token = required(result, "access_token")
    credentials.refresh_token = result.get("refresh_token") or (
        "" if code else credentials.refresh_token
    )
    credentials.expires = time() + int(result.get("expires_in") or 3600)
    if code or "scope" in result:
        credentials.writable = SCOPE in str(result.get("scope", "")).replace(",", " ").split()
    if code:
        credentials.state = credentials.session = credentials.verifier = ""
        credentials.pending_until = 0


async def pages(token: str, resource: str, **filters: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    params = {"limit": "100", **filters}
    for _ in range(50):
        data = await call("GET", f"/api/v1/{resource}", token, params=params)
        items = data.get("results")
        if not isinstance(items, list) or not all(isinstance(item, dict) for item in items):
            raise TodoistError("Ungültige Liste von Todoist.")
        rows.extend(items)
        if not data.get("next_cursor"):
            return rows
        params["cursor"] = required(data, "next_cursor")
    raise TodoistError("Bitte ein kleineres Todoist-Projekt wählen.")


async def projects(token: str) -> list[Project]:
    return [
        Project(id=required(p, "id"), name=required(p, "name"))
        for p in await pages(token, "projects")
        if not p.get("is_archived")
    ]


async def tasks(token: str, project: str) -> list[RemoteTask]:
    return [
        RemoteTask(id=required(t, "id"), title=required(t, "content"))
        for t in await pages(token, "tasks", project_id=project)
        if t.get("project_id") == project and not t.get("checked") and not t.get("is_deleted")
    ]


async def add(token: str, project: str, title: str) -> None:
    await call("POST", "/api/v1/tasks", token, json={"project_id": project, "content": title})


async def complete(token: str, project: str, task_id: str) -> None:
    # IDs come from a browser. Re-check the current project even if the task was cached.
    item = await call("GET", f"/api/v1/tasks/{task_id}", token)
    if item.get("project_id") != project or item.get("checked"):
        raise TodoistError("Die Aufgabe gehört nicht mehr zum geteilten Projekt.")
    await call("POST", f"/api/v1/tasks/{task_id}/close", token)
