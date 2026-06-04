import json
from typing import Any

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.db.models import User
from app.db.session import SessionLocal
from app.realtime import realtime_manager

router = APIRouter(prefix='/realtime', tags=['realtime'])


def get_admin_from_token(token: str | None, db: Session) -> User | None:
    if not token:
        return None

    try:
        payload = decode_token(token)
        user_id = int(payload['sub'])
    except Exception:
        return None

    user = db.get(User, user_id)

    if not user or not user.active or user.role != 'admin':
        return None

    return user


async def handle_socket_messages(websocket: WebSocket, scope: str) -> None:
    await realtime_manager.send_personal_message(
        websocket,
        'connected',
        {
            'scope': scope,
            'connections': realtime_manager.get_connection_count(),
        },
    )

    while True:
        raw_message = await websocket.receive_text()

        try:
            message: Any = json.loads(raw_message)
        except json.JSONDecodeError:
            message = raw_message

        if message == 'ping' or (
            isinstance(message, dict) and message.get('type') == 'ping'
        ):
            await realtime_manager.send_personal_message(websocket, 'pong')
            continue


@router.websocket('/public')
async def public_realtime(websocket: WebSocket):
    await realtime_manager.connect_public(websocket)

    try:
        await handle_socket_messages(websocket, 'public')
    except WebSocketDisconnect:
        pass
    finally:
        realtime_manager.disconnect(websocket)


@router.websocket('/admin')
async def admin_realtime(
    websocket: WebSocket,
    token: str | None = Query(default=None),
):
    db = SessionLocal()

    try:
        admin = get_admin_from_token(token, db)

        if not admin:
            await websocket.close(code=1008)
            return
    finally:
        db.close()

    await realtime_manager.connect_admin(websocket)

    try:
        await handle_socket_messages(websocket, 'admin')
    except WebSocketDisconnect:
        pass
    finally:
        realtime_manager.disconnect(websocket)
