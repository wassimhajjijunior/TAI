import asyncio
import json
import logging
from typing import Any

from fastapi import HTTPException
from starlette.concurrency import run_in_threadpool

from ..core import document_repository
from ..core.auth import tenant_from_token

logger = logging.getLogger(__name__)

# Browsers cannot set headers on a websocket, so the access token comes as ?access_token=...
_POLICY_VIOLATION = 1008


def serialize_documents(tenant_id: str) -> list[dict[str, object]]:
  return [
    document_repository.to_dict(item)
    for item in document_repository.list_documents(tenant_id)
  ]


async def websocket_documents(websocket: Any) -> None:
  token = str(websocket.query_params.get("access_token", "")).strip()
  try:
    tenant = await run_in_threadpool(tenant_from_token, token) if token else None
  except HTTPException:
    tenant = None
  if tenant is None:
    await websocket.close(code=_POLICY_VIOLATION)
    return

  await websocket.accept()
  previous_payload = ""

  try:
    initial_message = {
      "type": "documents.updated",
      "items": await run_in_threadpool(serialize_documents, tenant.tenant_id),
    }
    await websocket.send_json(initial_message)
    previous_payload = json.dumps(initial_message, sort_keys=True, ensure_ascii=False)

    while True:
      await asyncio.sleep(1.5)
      message = {
        "type": "documents.updated",
        "items": await run_in_threadpool(serialize_documents, tenant.tenant_id),
      }
      serialized = json.dumps(message, sort_keys=True, ensure_ascii=False)
      if serialized != previous_payload:
        await websocket.send_json(message)
        previous_payload = serialized
  except Exception as error:
    error_name = type(error).__name__
    if error_name in {"WebSocketDisconnect", "ClientDisconnected"}:
      return

    error_text = str(error)
    if "ConnectionClosed" in error_name or "close message has been sent" in error_text:
      return

    logger.debug("Live websocket ended with non-fatal error: %s", error)
    return


def register_websocket_routes(app: Any) -> None:
  app.router.add_websocket_route("/api/v1/live/documents", websocket_documents)
