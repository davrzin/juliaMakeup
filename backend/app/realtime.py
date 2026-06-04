import asyncio
from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import WebSocket

RealtimeChannel = Literal['admin', 'public', 'all']

_realtime_loop: asyncio.AbstractEventLoop | None = None


def set_realtime_loop(loop: asyncio.AbstractEventLoop) -> None:
    global _realtime_loop
    _realtime_loop = loop


def utc_iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class RealtimeConnectionManager:
    def __init__(self) -> None:
        self.admin_connections: set[WebSocket] = set()
        self.public_connections: set[WebSocket] = set()

    async def connect_admin(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.admin_connections.add(websocket)

    async def connect_public(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.public_connections.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self.admin_connections.discard(websocket)
        self.public_connections.discard(websocket)

    def get_connection_count(self) -> dict[str, int]:
        return {
            'admin': len(self.admin_connections),
            'public': len(self.public_connections),
            'total': len(self.admin_connections) + len(self.public_connections),
        }

    async def send_personal_message(
        self,
        websocket: WebSocket,
        event_type: str,
        payload: dict[str, Any] | None = None,
    ) -> None:
        await websocket.send_json(
            {
                'type': event_type,
                'payload': payload or {},
                'sentAt': utc_iso_now(),
            }
        )

    async def _broadcast_to(
        self,
        connections: set[WebSocket],
        event_type: str,
        payload: dict[str, Any] | None = None,
    ) -> None:
        message = {
            'type': event_type,
            'payload': payload or {},
            'sentAt': utc_iso_now(),
        }

        stale_connections: list[WebSocket] = []

        for websocket in list(connections):
            try:
                await websocket.send_json(message)
            except Exception:
                stale_connections.append(websocket)

        for websocket in stale_connections:
            self.disconnect(websocket)

    async def broadcast_admin(
        self,
        event_type: str,
        payload: dict[str, Any] | None = None,
    ) -> None:
        await self._broadcast_to(self.admin_connections, event_type, payload)

    async def broadcast_public(
        self,
        event_type: str,
        payload: dict[str, Any] | None = None,
    ) -> None:
        await self._broadcast_to(self.public_connections, event_type, payload)

    async def broadcast_all(
        self,
        event_type: str,
        payload: dict[str, Any] | None = None,
    ) -> None:
        await self.broadcast_admin(event_type, payload)
        await self.broadcast_public(event_type, payload)


realtime_manager = RealtimeConnectionManager()


def _log_broadcast_error(future: asyncio.Future) -> None:
    try:
        future.result()
    except Exception as error:
        print(f'Erro ao enviar evento em tempo real: {error}')


def publish_realtime_event(
    channel: RealtimeChannel,
    event_type: str,
    payload: dict[str, Any] | None = None,
) -> None:
    if _realtime_loop is None or _realtime_loop.is_closed():
        return

    if channel == 'admin':
        coroutine = realtime_manager.broadcast_admin(event_type, payload)
    elif channel == 'public':
        coroutine = realtime_manager.broadcast_public(event_type, payload)
    else:
        coroutine = realtime_manager.broadcast_all(event_type, payload)

    future = asyncio.run_coroutine_threadsafe(coroutine, _realtime_loop)
    future.add_done_callback(_log_broadcast_error)
