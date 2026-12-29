import secrets
from time import time
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, Header, HTTPException, Path, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthContext, active_member, valid_csrf
from app.core.config import Settings, get_settings
from app.database.models import HouseholdMembership, TodoistConnection, User
from app.database.session import get_session
from app.providers import todoist as provider
from app.providers.todoist import Project, TodoistError
from app.schemas.tasks import TaskCreate
from app.services import todoist as service

router = APIRouter(prefix="/todoist", tags=["todoist"], dependencies=[Depends(active_member)])
Auth = Annotated[AuthContext, Depends(active_member)]
Write = Annotated[AuthContext, Depends(valid_csrf)]
DB = Annotated[AsyncSession, Depends(get_session)]
Config = Annotated[Settings, Depends(get_settings)]


class Callback(BaseModel):
    code: str = Field(min_length=1, max_length=2048)
    state: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,128}$")


class Share(BaseModel):
    project: str | None = Field(max_length=80)


class SharedTask(BaseModel):
    id: str
    title: str
    owner: str
    editable: bool


class Overview(BaseModel):
    enabled: bool
    connected: bool = False
    writable: bool = False
    project: str | None = None
    tasks: list[SharedTask] = Field(default_factory=list)
    unavailable: bool = False


@router.get("")
async def overview(auth: Auth, database: DB, settings: Config, response: Response) -> Overview:
    response.headers["Cache-Control"] = "no-store"
    result = Overview(enabled=bool(settings.todoist_encryption_key))
    rows = (
        await database.execute(
            select(TodoistConnection, User.display_name)
            .join(HouseholdMembership, HouseholdMembership.id == TodoistConnection.membership_id)
            .join(User, User.id == HouseholdMembership.user_id)
            .where(HouseholdMembership.household_id == auth.household.id, User.is_active.is_(True))
            .order_by(TodoistConnection.membership_id)
        )
    ).all()
    for link, owner in rows:
        own = link.membership_id == auth.membership.id
        try:
            if own:
                result.project = link.project_name
                credentials = service.decrypt(link, settings)
                result.connected = bool(credentials.access_token)
                result.writable = credentials.writable
            if link.project_id:
                items = await service.shared_tasks(
                    database, settings, link.membership_id, link.project_id
                )
                result.tasks.extend(
                    SharedTask(
                        id=t.id, title=t.title, owner=owner, editable=own and result.writable
                    )
                    for t in items
                )
        except TodoistError:
            result.unavailable = True
    return result


@router.post("/start")
async def start(
    auth: Write, database: DB, settings: Config, origin: Annotated[str, Header()]
) -> dict[str, str]:
    location = urlsplit(origin)
    if origin not in settings.auth_origins or (
        location.scheme != "https"
        and not (location.hostname == "localhost" and settings.app_env == "development")
    ):
        raise HTTPException(400, "Todoist bitte über HTTPS oder am PC über localhost verbinden.")
    service.cipher(settings)
    redirect = origin + "/settings/tasks"
    link = await service.locked(database, auth.membership.id)
    if not link:
        link = TodoistConnection(membership_id=auth.membership.id)
        credentials = await provider.register(redirect)
    else:
        credentials = service.decrypt(link, settings)
        if credentials.redirect_uri != redirect:
            raise HTTPException(409, "Bitte zuerst die bisherige Verbindung trennen.")
    url = provider.authorize(credentials, auth.auth_session.id)
    await service.save(database, settings, link, credentials)
    return {"url": url}


@router.post("/finish", status_code=204)
async def finish(payload: Callback, auth: Write, database: DB, settings: Config) -> None:
    link = await service.locked(database, auth.membership.id)
    if not link:
        raise HTTPException(400, "Keine laufende Anmeldung.")
    credentials = service.decrypt(link, settings)
    if (
        credentials.session != auth.auth_session.id
        or credentials.pending_until < time()
        or not secrets.compare_digest(payload.state, credentials.state)
    ):
        raise HTTPException(400, "Die Anmeldung ist ungültig oder abgelaufen.")
    await provider.exchange(credentials, payload.code)
    # A new grant can belong to a different person. Never carry sharing across grants.
    link.project_id = link.project_name = None
    await service.save(database, settings, link, credentials)


@router.get("/projects")
async def projects(auth: Auth, database: DB, settings: Config, response: Response) -> list[Project]:
    response.headers["Cache-Control"] = "no-store"
    _, credentials = await service.connected(database, settings, auth.membership.id)
    return await provider.projects(credentials.access_token)


@router.put("/project", status_code=204)
async def share(payload: Share, auth: Write, database: DB, settings: Config) -> None:
    if payload.project:
        link, credentials = await service.connected(database, settings, auth.membership.id)
        options = await provider.projects(credentials.access_token)
        project = next((p for p in options if p.id == payload.project), None)
        if not project:
            raise HTTPException(404, "Projekt nicht verfügbar.")
        link.project_id, link.project_name = project.id, project.name
    else:
        current = await service.locked(database, auth.membership.id)
        if current:
            current.project_id = current.project_name = None
    await database.commit()
    service.invalidate(auth.membership.id)


@router.delete("", status_code=204)
async def disconnect(auth: Write, database: DB) -> None:
    link = await service.locked(database, auth.membership.id)
    if link:
        await database.delete(link)
        await database.commit()
        service.invalidate(auth.membership.id)


async def writable(auth: Write, database: DB, settings: Config) -> tuple[str, str]:
    link, credentials = await service.connected(database, settings, auth.membership.id)
    if not link.project_id or not credentials.writable:
        raise HTTPException(403, "Kein eigenes Projekt mit Schreibzugriff freigegeben.")
    return credentials.access_token, link.project_id


@router.post("/tasks", status_code=204)
async def add(payload: TaskCreate, auth: Write, database: DB, settings: Config) -> None:
    token, project = await writable(auth, database, settings)
    await provider.add(token, project, payload.title)
    service.invalidate(auth.membership.id)


@router.post("/tasks/{task_id}/close", status_code=204)
async def close(
    task_id: Annotated[str, Path(pattern=r"^[a-zA-Z0-9_-]{1,80}$")],
    auth: Write,
    database: DB,
    settings: Config,
) -> None:
    token, project = await writable(auth, database, settings)
    await provider.complete(token, project, task_id)
    service.invalidate(auth.membership.id)
