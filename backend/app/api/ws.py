from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
import logging

from app.utils.auth import verify_token
from app.services.websocket_manager import ws_manager

router = APIRouter(tags=["WebSocket"])
logger = logging.getLogger("ws_router")


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str | None = Query(None)
):
    user_id = None
    if token:
        try:
            payload = verify_token(token, "access")
            user_id = payload.get("sub")
        except Exception as e:
            logger.warning(f"Invalid WebSocket token: {e}")

    await ws_manager.connect(websocket, user_id=user_id)
    
    try:
        while True:
            # Keep connection alive and receive ping/pong
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, user_id=user_id)
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        ws_manager.disconnect(websocket, user_id=user_id)
