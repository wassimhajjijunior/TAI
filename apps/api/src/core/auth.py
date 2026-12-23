"""Who is calling: Supabase access token -> user -> tenant.

The token is checked by Supabase Auth itself (GET /auth/v1/user), so the API needs no JWT secret.
Results are cached for a minute per token to keep that call off the hot path.
"""

import hashlib
import logging
import threading
import time
from dataclasses import dataclass
from typing import Annotated, Any

import requests
from fastapi import Depends, Header, HTTPException

from . import document_repository
from .supabase_client import get_supabase_settings

logger = logging.getLogger(__name__)

TOKEN_CACHE_SECONDS = 60
_TOKEN_CACHE_MAX_ENTRIES = 1000
_AUTH_TIMEOUT_SECONDS = 5


@dataclass(frozen=True)
class TenantContext:
    user_id: str
    email: str
    tenant_id: str
    tenant_name: str
    role: str

    @property
    def is_demo(self) -> bool:
        return self.role == "demo"


_cache: dict[str, tuple[float, TenantContext]] = {}
_cache_lock = threading.Lock()


def _error(status: int, message: str, code: str) -> HTTPException:
    headers = {"WWW-Authenticate": "Bearer"} if status == 401 else None
    return HTTPException(status_code=status, detail={"message": message, "code": code, "field": None}, headers=headers)


def _fetch_auth_user(token: str) -> dict[str, Any]:
    settings = get_supabase_settings()
    try:
        response = requests.get(
            f"{settings.url}/auth/v1/user",
            headers={"apikey": settings.anon_key, "Authorization": f"Bearer {token}"},
            timeout=_AUTH_TIMEOUT_SECONDS,
        )
    except requests.RequestException as error:
        logger.error("Supabase Auth unreachable: %s", error)
        raise _error(503, "Authentication service unavailable", "auth_unavailable") from error
    if response.status_code in (401, 403):
        raise _error(401, "Your session has expired. Please sign in again.", "invalid_token")
    if not response.ok:
        logger.error("Supabase Auth returned HTTP %s", response.status_code)
        raise _error(503, "Authentication service unavailable", "auth_unavailable")
    user = response.json()
    if not isinstance(user, dict) or not user.get("id"):
        raise _error(401, "Your session has expired. Please sign in again.", "invalid_token")
    return user


def _resolve_tenant(user: dict[str, Any]) -> TenantContext:
    user_id = str(user["id"])
    email = str(user.get("email") or "")
    membership = document_repository.get_tenant_membership(user_id)
    if membership is None:
        metadata = user.get("user_metadata") if isinstance(user.get("user_metadata"), dict) else {}
        company = str(metadata.get("company_name") or "").strip() or email.split("@")[0] or "My company"
        logger.info("Creating a workspace for user %s (no membership found)", user_id)
        membership = document_repository.create_tenant_for_user(user_id, company)
    return TenantContext(
        user_id=user_id,
        email=email,
        tenant_id=membership.tenant_id,
        tenant_name=membership.tenant_name,
        role=membership.role,
    )


def tenant_from_token(token: str) -> TenantContext:
    key = hashlib.sha256(token.encode()).hexdigest()
    now = time.monotonic()
    with _cache_lock:
        cached = _cache.get(key)
        if cached and cached[0] > now:
            return cached[1]

    context = _resolve_tenant(_fetch_auth_user(token))

    with _cache_lock:
        if len(_cache) >= _TOKEN_CACHE_MAX_ENTRIES:
            for stale in [k for k, (expiry, _) in _cache.items() if expiry <= now]:
                del _cache[stale]
            if len(_cache) >= _TOKEN_CACHE_MAX_ENTRIES:
                _cache.clear()
        _cache[key] = (now + TOKEN_CACHE_SECONDS, context)
    return context


def bearer_token(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise _error(401, "Sign in to continue.", "missing_token")
    token = authorization[7:].strip()
    if not token:
        raise _error(401, "Sign in to continue.", "missing_token")
    return token


def get_current_tenant(authorization: Annotated[str | None, Header()] = None) -> TenantContext:
    """FastAPI dependency: the caller's tenant, or 401."""
    return tenant_from_token(bearer_token(authorization))


CurrentTenant = Annotated[TenantContext, Depends(get_current_tenant)]


def clear_token_cache() -> None:
    with _cache_lock:
        _cache.clear()
