from datetime import date
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthContext, active_member, valid_csrf
from app.core.config import Settings, get_settings
from app.core.time import ensure_utc, utc_now
from app.database.models import CalendarDisplay, Household
from app.database.session import get_session

router = APIRouter(prefix="/calendar/display", tags=["calendar"])


class Selection(BaseModel):
    view: Literal["day", "week", "month", "agenda"] = "day"
    anchor: date | None = None


@router.get("")
async def read_display(
    auth: AuthContext = Depends(active_member),
    database: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> Selection:
    current = await database.get(CalendarDisplay, auth.household.id)
    if current is None:
        return Selection()
    zone = ZoneInfo(settings.app_timezone)
    today = utc_now().astimezone(zone).date()
    same_day = ensure_utc(current.updated_at).astimezone(zone).date() == today
    return Selection.model_validate(
        {"view": current.view, "anchor": current.anchor if same_day else None}
    )


@router.put("", dependencies=[Depends(valid_csrf)])
async def change_display(
    choice: Selection,
    auth: AuthContext = Depends(active_member),
    database: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> Selection:
    now = utc_now()
    today = now.astimezone(ZoneInfo(settings.app_timezone)).date()
    if choice.anchor:
        months = (choice.anchor.year - today.year) * 12 + choice.anchor.month - today.month
        if not 0 <= months <= 2:
            raise HTTPException(422, "Datum außerhalb des geladenen Zeitraums.")
    await database.execute(
        select(Household.id).where(Household.id == auth.household.id).with_for_update()
    )
    await database.merge(
        CalendarDisplay(
            household_id=auth.household.id, view=choice.view, anchor=choice.anchor, updated_at=now
        )
    )
    await database.commit()
    return choice
