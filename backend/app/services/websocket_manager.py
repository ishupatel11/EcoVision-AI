import json
import logging
from typing import Dict, Set
from fastapi import WebSocket
import uuid

logger = logging.getLogger("websocket_manager")


class WebSocketManager:
    def __init__(self):
        # Map user_id (str) -> Set[WebSocket]
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # Unauthenticated connections
        self.anonymous_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket, user_id: str | None = None):
        await websocket.accept()
        if user_id:
            if user_id not in self.active_connections:
                self.active_connections[user_id] = set()
            self.active_connections[user_id].add(websocket)
            logger.info(f"WebSocket connected for user {user_id}")
        else:
            self.anonymous_connections.add(websocket)
            logger.info("WebSocket connected for anonymous client")

    def disconnect(self, websocket: WebSocket, user_id: str | None = None):
        if user_id and user_id in self.active_connections:
            self.active_connections[user_id].discard(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
            logger.info(f"WebSocket disconnected for user {user_id}")
        else:
            self.anonymous_connections.discard(websocket)
            logger.info("WebSocket disconnected for anonymous client")

    async def send_personal_event(self, user_id: str, event_type: str, data: dict):
        """Send a JSON payload event to all active websockets of a specific user."""
        if user_id in self.active_connections:
            message = json.dumps({"event": event_type, "data": data})
            dead_sockets = set()
            for ws in self.active_connections[user_id]:
                try:
                    await ws.send_text(message)
                except Exception as e:
                    logger.error(f"Error sending websocket to user {user_id}: {e}")
                    dead_sockets.add(ws)
            for ws in dead_sockets:
                self.disconnect(ws, user_id)

    async def broadcast_event(self, event_type: str, data: dict):
        """Broadcast an event to ALL active WebSocket connections (authenticated + anonymous)."""
        message = json.dumps({"event": event_type, "data": data})
        all_sockets = set()
        for sockets in self.active_connections.values():
            all_sockets.update(sockets)
        all_sockets.update(self.anonymous_connections)

        for ws in all_sockets:
            try:
                await ws.send_text(message)
            except Exception as e:
                logger.error(f"Error broadcasting websocket message: {e}")

    async def broadcast(self, data: dict):
        """Broadcast arbitrary payload to all connected clients."""
        event_type = data.get("type", "CLUSTER_UPDATE") if isinstance(data, dict) else "CLUSTER_UPDATE"
        await self.broadcast_event(event_type, data)



ws_manager = WebSocketManager()
