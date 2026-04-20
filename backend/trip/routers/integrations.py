import json
import re
from datetime import date
from typing import Annotated, Any

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlmodel import select

from ..deps import SessionDep, get_current_username
from ..models.models import Category, Place, User
from ..utils.date import dt_utc, dt_utc_offset
from ..utils.utils import generate_urlsafe

router = APIRouter(prefix="/api/integrations", tags=["integrations"])


class TelegramBindRequest(BaseModel):
    public_base_url: str


class TelegramBindResponse(BaseModel):
    bind_code: str
    expires: str
    bot_username: str | None = None
    webhook_url: str


class TelegramStatusResponse(BaseModel):
    enabled: bool
    configured: bool
    connected: bool
    bot_id: str | None = None
    chat_id: str | None = None
    bind_code: str | None = None
    bind_code_expires: str | None = None


class AiTestResponse(BaseModel):
    ok: bool
    model: str
    message: str


class AiPlaceDraft(BaseModel):
    name: str | None = None
    place: str | None = None
    lat: float | None = None
    lng: float | None = None
    category: str | None = None
    description: str | None = None
    activities: str | None = None
    visit_start_date: date | None = None
    visit_end_date: date | None = None
    visit_start_time: str | None = None
    visit_end_time: str | None = None

    @field_validator("visit_start_time", "visit_end_time")
    @classmethod
    def validate_time(cls, value: str | None) -> str | None:
        if value in (None, ""):
            return None
        if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", value):
            return None
        return value


def _telegram_api_url(token: str, method: str) -> str:
    return f"https://api.telegram.org/bot{token}/{method}"


def _normalize_public_base_url(value: str) -> str:
    value = value.strip().rstrip("/")
    if not value.startswith("https://"):
        raise HTTPException(status_code=400, detail="Telegram webhook requires a public HTTPS URL")
    return value


def _generate_bind_code() -> str:
    token = generate_urlsafe().replace("_", "").replace("-", "").upper()
    return f"TRIP-{token[:6]}"


async def _telegram_post(token: str, method: str, payload: dict[str, Any]) -> dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(_telegram_api_url(token, method), json=payload)
            data = response.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Telegram request failed: {exc}") from exc

    if not response.is_success or not data.get("ok"):
        description = data.get("description") if isinstance(data, dict) else "Telegram request failed"
        raise HTTPException(status_code=400, detail=description)
    return data


async def _telegram_get_me(token: str) -> dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(_telegram_api_url(token, "getMe"))
            data = response.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Telegram token validation failed: {exc}") from exc

    if not response.is_success or not data.get("ok"):
        description = data.get("description") if isinstance(data, dict) else "Invalid Telegram bot token"
        raise HTTPException(status_code=400, detail=description)
    return data["result"]


async def _test_openai_compatible_ai(user: User) -> AiTestResponse:
    if not user.ai_enabled:
        raise HTTPException(status_code=400, detail="Enable AI Parsing first")
    if not user.ai_api_key:
        raise HTTPException(status_code=400, detail="AI API Key is required")
    if not user.ai_base_url:
        raise HTTPException(status_code=400, detail="AI API Base URL is required")
    if not user.ai_model:
        raise HTTPException(status_code=400, detail="AI model is required")

    endpoint = user.ai_base_url.rstrip("/") + "/chat/completions"
    payload = {
        "model": user.ai_model,
        "messages": [
            {
                "role": "system",
                "content": "Reply with exactly: TRIP_AI_OK",
            },
            {
                "role": "user",
                "content": "connection test",
            },
        ],
        "temperature": 0,
        "max_tokens": 20,
    }

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                endpoint,
                json=payload,
                headers={
                    "Authorization": f"Bearer {user.ai_api_key}",
                    "Content-Type": "application/json",
                },
            )
            data = response.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"AI request failed: {exc}") from exc

    if not response.is_success:
        detail = data.get("error", {}).get("message") if isinstance(data, dict) else None
        raise HTTPException(status_code=400, detail=detail or "AI request failed")

    try:
        message = data["choices"][0]["message"]["content"]
    except Exception as exc:
        raise HTTPException(status_code=400, detail="AI response format is invalid") from exc

    return AiTestResponse(ok=True, model=user.ai_model, message=message.strip())


def _extract_json_object(text: str) -> dict[str, Any]:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?", "", text, flags=re.IGNORECASE).strip()
        text = re.sub(r"```$", "", text).strip()

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, flags=re.DOTALL)
        if not match:
            raise HTTPException(status_code=400, detail="AI did not return JSON")
        data = json.loads(match.group(0))

    if not isinstance(data, dict):
        raise HTTPException(status_code=400, detail="AI JSON response is invalid")
    return data


async def _parse_place_with_ai(user: User, text: str) -> AiPlaceDraft:
    if not user.ai_enabled or not user.ai_api_key or not user.ai_base_url or not user.ai_model:
        raise HTTPException(status_code=400, detail="AI is not configured")

    endpoint = user.ai_base_url.rstrip("/") + "/chat/completions"
    model = user.ai_model
    if user.ai_provider == "deepseek" and user.ai_model == "deepseek-reasoner":
        model = "deepseek-chat"

    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You extract travel place records from Telegram messages for a map app. "
                    "Return only one JSON object. Do not use markdown. "
                    "Schema: name string|null, place string|null, lat number|null, lng number|null, "
                    "category string|null, description string|null, activities string|null, "
                    "visit_start_date YYYY-MM-DD|null, visit_end_date YYYY-MM-DD|null, "
                    "visit_start_time HH:MM|null, visit_end_time HH:MM|null. "
                    "name is the place/city/attraction name. place is the city/address/country label. "
                    "activities is a short note about what the user did there. "
                    "Use null when information is missing. If coordinates are obvious for a well-known city or "
                    "landmark, provide approximate lat/lng."
                ),
            },
            {"role": "user", "content": text},
        ],
        "temperature": 0,
        "max_tokens": 800,
        "response_format": {"type": "json_object"},
    }

    try:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                endpoint,
                json=payload,
                headers={
                    "Authorization": f"Bearer {user.ai_api_key}",
                    "Content-Type": "application/json",
                },
            )
            data = response.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"AI request failed: {exc}") from exc

    if not response.is_success:
        detail = data.get("error", {}).get("message") if isinstance(data, dict) else None
        raise HTTPException(status_code=400, detail=detail or "AI request failed")

    try:
        content = data["choices"][0]["message"]["content"]
    except Exception as exc:
        raise HTTPException(status_code=400, detail="AI response format is invalid") from exc

    return AiPlaceDraft.model_validate(_extract_json_object(content))


async def _geocode_place_with_google(user: User, draft: AiPlaceDraft) -> AiPlaceDraft:
    if draft.lat is not None and draft.lng is not None:
        return draft
    if not user.google_apikey:
        return draft

    query = ", ".join(part for part in [draft.name, draft.place] if part)
    if not query:
        return draft

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                "https://maps.googleapis.com/maps/api/geocode/json",
                params={"address": query, "key": user.google_apikey},
            )
            data = response.json()
    except Exception:
        return draft

    if not response.is_success or data.get("status") != "OK" or not data.get("results"):
        return draft

    result = data["results"][0]
    location = result.get("geometry", {}).get("location", {})
    draft.lat = location.get("lat")
    draft.lng = location.get("lng")
    if not draft.place:
        draft.place = result.get("formatted_address")
    return draft


def _get_or_create_category(session: SessionDep, user: User, name: str | None) -> Category:
    category_name = (name or "Telegram").strip() or "Telegram"
    db_category = session.exec(
        select(Category).where(Category.user == user.username).where(Category.name == category_name)
    ).first()
    if db_category:
        return db_category

    db_category = Category(name=category_name, color="#10b981", user=user.username)
    session.add(db_category)
    session.commit()
    session.refresh(db_category)
    return db_category


def _create_place_from_draft(session: SessionDep, user: User, draft: AiPlaceDraft) -> Place:
    if not draft.name:
        raise HTTPException(status_code=400, detail="AI could not find a place name")
    if draft.lat is None or draft.lng is None:
        raise HTTPException(status_code=400, detail="AI could not find coordinates")

    category = _get_or_create_category(session, user, draft.category)
    db_place = Place(
        name=draft.name.strip(),
        lat=draft.lat,
        lng=draft.lng,
        place=(draft.place or draft.name).strip(),
        description=draft.description,
        activities=draft.activities,
        visit_start_date=draft.visit_start_date,
        visit_end_date=draft.visit_end_date,
        visit_start_time=draft.visit_start_time,
        visit_end_time=draft.visit_end_time,
        visited=True,
        category_id=category.id,
        user=user.username,
    )
    session.add(db_place)
    session.commit()
    session.refresh(db_place)
    return db_place


async def _send_telegram_message(token: str, chat_id: str, text: str):
    await _telegram_post(
        token,
        "sendMessage",
        {
            "chat_id": chat_id,
            "text": text,
            "disable_web_page_preview": True,
        },
    )


@router.get("/telegram/status", response_model=TelegramStatusResponse)
def telegram_status(session: SessionDep, current_user: Annotated[str, Depends(get_current_username)]):
    db_user = session.get(User, current_user)
    bind_code = db_user.telegram_bind_code
    bind_expires = db_user.telegram_bind_code_expires
    if bind_expires and bind_expires < dt_utc():
        bind_code = None
        bind_expires = None

    return TelegramStatusResponse(
        enabled=bool(db_user.telegram_enabled),
        configured=bool(db_user.telegram_bot_token),
        connected=bool(db_user.telegram_chat_id),
        bot_id=db_user.telegram_bot_id,
        chat_id=db_user.telegram_chat_id,
        bind_code=bind_code,
        bind_code_expires=bind_expires.isoformat() if bind_expires else None,
    )


@router.post("/telegram/bind-code", response_model=TelegramBindResponse)
async def create_telegram_bind_code(
    request: TelegramBindRequest,
    session: SessionDep,
    current_user: Annotated[str, Depends(get_current_username)],
):
    db_user = session.get(User, current_user)
    if not db_user.telegram_enabled:
        raise HTTPException(status_code=400, detail="Enable Telegram first")
    if not db_user.telegram_bot_token:
        raise HTTPException(status_code=400, detail="Telegram Bot API Token is required")

    bot = await _telegram_get_me(db_user.telegram_bot_token)
    db_user.telegram_bot_id = str(bot.get("id")) if bot.get("id") is not None else db_user.telegram_bot_id
    public_base_url = _normalize_public_base_url(request.public_base_url)
    if not db_user.telegram_webhook_secret:
        db_user.telegram_webhook_secret = generate_urlsafe()

    webhook_url = f"{public_base_url}/api/integrations/telegram/webhook/{db_user.telegram_webhook_secret}"
    await _telegram_post(
        db_user.telegram_bot_token,
        "setWebhook",
        {
            "url": webhook_url,
            "allowed_updates": ["message"],
        },
    )

    db_user.telegram_bind_code = _generate_bind_code()
    db_user.telegram_bind_code_expires = dt_utc_offset(15)
    session.add(db_user)
    session.commit()
    session.refresh(db_user)

    return TelegramBindResponse(
        bind_code=db_user.telegram_bind_code,
        expires=db_user.telegram_bind_code_expires.isoformat(),
        bot_username=bot.get("username"),
        webhook_url=webhook_url,
    )


@router.post("/telegram/test")
async def test_telegram_connection(
    session: SessionDep, current_user: Annotated[str, Depends(get_current_username)]
):
    db_user = session.get(User, current_user)
    if not db_user.telegram_bot_token or not db_user.telegram_chat_id:
        raise HTTPException(status_code=400, detail="Telegram is not connected")

    await _send_telegram_message(
        db_user.telegram_bot_token,
        db_user.telegram_chat_id,
        "TRIP Telegram connection is working.",
    )
    return {"ok": True}


@router.delete("/telegram/binding")
def clear_telegram_binding(session: SessionDep, current_user: Annotated[str, Depends(get_current_username)]):
    db_user = session.get(User, current_user)
    db_user.telegram_chat_id = None
    db_user.telegram_bind_code = None
    db_user.telegram_bind_code_expires = None
    session.add(db_user)
    session.commit()
    return {"ok": True}


@router.post("/ai/test", response_model=AiTestResponse)
async def test_ai_connection(
    session: SessionDep, current_user: Annotated[str, Depends(get_current_username)]
):
    db_user = session.get(User, current_user)
    return await _test_openai_compatible_ai(db_user)


@router.post("/telegram/webhook/{secret}")
async def telegram_webhook(secret: str, payload: dict[str, Any], session: SessionDep):
    db_user = session.exec(select(User).where(User.telegram_webhook_secret == secret)).first()
    if not db_user or not db_user.telegram_enabled or not db_user.telegram_bot_token:
        return {"ok": True}

    message = payload.get("message") or payload.get("edited_message") or {}
    text = (message.get("text") or "").strip()
    chat = message.get("chat") or {}
    chat_id = chat.get("id")
    if not text or chat_id is None:
        return {"ok": True}

    if db_user.telegram_bind_code and db_user.telegram_bind_code_expires:
        normalized_text = re.sub(r"\s+", "", text).upper()
        normalized_code = re.sub(r"\s+", "", db_user.telegram_bind_code).upper()
        if normalized_text == normalized_code and db_user.telegram_bind_code_expires >= dt_utc():
            db_user.telegram_chat_id = str(chat_id)
            db_user.telegram_bind_code = None
            db_user.telegram_bind_code_expires = None
            session.add(db_user)
            session.commit()
            await _send_telegram_message(
                db_user.telegram_bot_token,
                str(chat_id),
                "TRIP connected successfully. You can return to the website and send a test message.",
            )
            return {"ok": True, "bound": True}

    if db_user.telegram_chat_id and str(chat_id) == db_user.telegram_chat_id:
        try:
            draft = await _parse_place_with_ai(db_user, text)
            draft = await _geocode_place_with_google(db_user, draft)
            place = _create_place_from_draft(session, db_user, draft)
        except HTTPException as exc:
            await _send_telegram_message(
                db_user.telegram_bot_token,
                str(chat_id),
                f"TRIP could not create a place: {exc.detail}",
            )
            return {"ok": True, "created": False}

        await _send_telegram_message(
            db_user.telegram_bot_token,
            str(chat_id),
            f"TRIP created place: {place.name}\nLocation: {place.place}",
        )
    return {"ok": True}
