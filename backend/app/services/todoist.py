import time
from dataclasses import dataclass

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.database.models import TodoistConnection
from app.providers import todoist as provider
from app.providers.todoist import Credentials, RemoteTask, TodoistError


@dataclass
class CachedTasks:
    project: str
    valid_until: float
    tasks: list[RemoteTask]


_cache: dict[str, CachedTasks] = {}


def invalidate(member: str) -> None:
    _cache.pop(member, None)


def cipher(settings: Settings) -> Fernet:
    try:
        return Fernet(settings.todoist_encryption_key)
    except ValueError:
        raise TodoistError("Todoist ist auf diesem Server noch nicht eingerichtet.") from None


def decrypt(link: TodoistConnection, settings: Settings) -> Credentials:
    try:
        return Credentials.model_validate_json(cipher(settings).decrypt(link.credentials))
    except (InvalidToken, ValueError):
        raise TodoistError("Bitte Todoist trennen und erneut verbinden.") from None


async def save(
    database: AsyncSession, settings: Settings, link: TodoistConnection, credentials: Credentials
) -> None:
    link.credentials = cipher(settings).encrypt(credentials.model_dump_json().encode()).decode()
    database.add(link)
    await database.commit()
    invalidate(link.membership_id)


async def locked(database: AsyncSession, member: str) -> TodoistConnection | None:
    result = await database.scalars(
        select(TodoistConnection)
        .where(TodoistConnection.membership_id == member)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    return result.one_or_none()


async def connected(
    database: AsyncSession, settings: Settings, member: str
) -> tuple[TodoistConnection, Credentials]:
    link = await locked(database, member)
    if not link:
        raise TodoistError("Bitte zuerst Todoist verbinden.")
    credentials = decrypt(link, settings)
    if not credentials.access_token:
        raise TodoistError("Bitte die Anmeldung bei Todoist abschließen.")
    if credentials.expires <= time.time() + 60:
        # Keep the row locked through refresh so workers never reuse a rotated token.
        await provider.exchange(credentials)
        await save(database, settings, link, credentials)
    return link, credentials


async def shared_tasks(
    database: AsyncSession, settings: Settings, member: str, project: str
) -> list[RemoteTask]:
    cached = _cache.get(member)
    if cached and cached.project == project and cached.valid_until > time.monotonic():
        return cached.tasks
    link, credentials = await connected(database, settings, member)
    if link.project_id != project:
        return []
    items = await provider.tasks(credentials.access_token, project)
    _cache[member] = CachedTasks(project, time.monotonic() + 30, items)
    return items
