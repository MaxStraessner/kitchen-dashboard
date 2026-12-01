from __future__ import annotations

from functools import lru_cache

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.time import utc_now
from app.database.models import CameraModeState
from app.schemas.camera import CameraModeStatus


class CameraModeService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def status(self, session: AsyncSession) -> CameraModeStatus:
        return self._present(await self._state(session, lock=False))

    async def activate(self, session: AsyncSession) -> CameraModeStatus:
        state = await self._state(session, lock=True)
        state.active = True
        state.expires_at = None
        state.revision += 1
        state.updated_at = utc_now()
        await session.commit()
        return self._present(state)

    async def deactivate(self, session: AsyncSession) -> CameraModeStatus:
        state = await self._state(session, lock=True)
        if state.active or state.expires_at is not None:
            state.active = False
            state.expires_at = None
            state.revision += 1
            state.updated_at = utc_now()
            await session.commit()
        return self._present(state)

    async def _state(self, session: AsyncSession, *, lock: bool) -> CameraModeState:
        statement = select(CameraModeState).where(CameraModeState.id == 1)
        if lock:
            statement = statement.with_for_update()
        state = (await session.execute(statement)).scalar_one_or_none()
        if state is not None:
            return state

        state = CameraModeState(
            id=1,
            active=False,
            expires_at=None,
            revision=0,
            updated_at=utc_now(),
        )
        session.add(state)
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()
        return (await session.execute(statement)).scalar_one()

    def _present(self, state: CameraModeState) -> CameraModeStatus:
        return CameraModeStatus(
            active=state.active,
            expires_at=None,
            stream_url=self.settings.camera_stream_url,
            revision=state.revision,
        )


@lru_cache
def get_camera_mode_service() -> CameraModeService:
    return CameraModeService(get_settings())
