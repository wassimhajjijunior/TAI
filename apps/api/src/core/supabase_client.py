import os
from dataclasses import dataclass

from .env import load_local_env_if_present, required_env


@dataclass(frozen=True)
class SupabaseSettings:
  url: str
  anon_key: str
  service_role_key: str


_LOOPBACK_HOSTS = ("://localhost", "://127.0.0.1")


def _resolve_url(url: str) -> str:
  # Inside a container, localhost is the container itself: reach the host instead.
  if os.getenv("RUNNING_IN_DOCKER") == "1":
    for loopback in _LOOPBACK_HOSTS:
      url = url.replace(loopback, "://host.docker.internal")
  return url


def get_supabase_settings() -> SupabaseSettings:
  load_local_env_if_present()
  return SupabaseSettings(
    _resolve_url(required_env("SUPABASE_URL")),
    required_env("SUPABASE_ANON_KEY"),
    required_env("SUPABASE_SERVICE_ROLE_KEY"),
  )
