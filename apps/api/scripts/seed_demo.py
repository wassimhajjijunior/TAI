"""Create (or repair) the shared demo account and its workspace.

The landing page's "Try the live app" button signs in with this account. It is attached to the demo
tenant through app_metadata (only the service role can set it), with the read-mostly "demo" role.
Safe to run again: it updates the password and membership instead of failing.

Usage (from apps/api, with the local .env):
    uv run --no-project --with-requirements requirements.txt python scripts/seed_demo.py
"""

import os
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.core.supabase_client import get_supabase_settings

DEMO_TENANT_ID = os.getenv("DEMO_TENANT_ID", "00000000-0000-0000-0000-000000000001")
DEMO_TENANT_NAME = os.getenv("DEMO_TENANT_NAME", "Atlas Voyages Pro (demo)")
DEMO_EMAIL = os.getenv("DEMO_EMAIL", "demo@example.com")
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "tai-demo-2026")
TIMEOUT = 15


def _admin_headers(service_key: str) -> dict[str, str]:
    return {"apikey": service_key, "Authorization": f"Bearer {service_key}", "Content-Type": "application/json"}


def _find_user_id(base_url: str, headers: dict[str, str], email: str) -> str | None:
    page = 1
    while True:
        response = requests.get(
            f"{base_url}/auth/v1/admin/users", headers=headers, params={"page": page, "per_page": 200}, timeout=TIMEOUT
        )
        response.raise_for_status()
        users = response.json().get("users", [])
        for user in users:
            if str(user.get("email", "")).lower() == email.lower():
                return str(user["id"])
        if len(users) < 200:
            return None
        page += 1


def main() -> int:
    settings = get_supabase_settings()
    base_url = settings.url.replace("host.docker.internal", "localhost")
    headers = _admin_headers(settings.service_role_key)
    rest = f"{base_url}/rest/v1"

    # 1. The demo tenant exists and has a real name.
    requests.post(
        f"{rest}/tenants",
        headers={**headers, "Prefer": "resolution=merge-duplicates"},
        json={"id": DEMO_TENANT_ID, "name": DEMO_TENANT_NAME},
        timeout=TIMEOUT,
    ).raise_for_status()

    # 2. The demo user exists, confirmed, attached to the demo tenant.
    app_metadata = {"tenant_id": DEMO_TENANT_ID, "role": "demo"}
    user_id = _find_user_id(base_url, headers, DEMO_EMAIL)
    if user_id is None:
        response = requests.post(
            f"{base_url}/auth/v1/admin/users",
            headers=headers,
            json={
                "email": DEMO_EMAIL,
                "password": DEMO_PASSWORD,
                "email_confirm": True,
                "app_metadata": app_metadata,
                "user_metadata": {"company_name": DEMO_TENANT_NAME},
            },
            timeout=TIMEOUT,
        )
        response.raise_for_status()
        user_id = str(response.json()["id"])
        print(f"created demo user {DEMO_EMAIL}")
    else:
        requests.put(
            f"{base_url}/auth/v1/admin/users/{user_id}",
            headers=headers,
            json={"password": DEMO_PASSWORD, "email_confirm": True, "app_metadata": app_metadata},
            timeout=TIMEOUT,
        ).raise_for_status()
        print(f"updated demo user {DEMO_EMAIL}")

    # 3. Membership points at the demo tenant (the sign-up trigger does this for a new user;
    #    this also repairs a user that was created before migration 0016).
    requests.post(
        f"{rest}/tenant_members",
        headers={**headers, "Prefer": "resolution=merge-duplicates"},
        json={"user_id": user_id, "tenant_id": DEMO_TENANT_ID, "role": "demo"},
        timeout=TIMEOUT,
    ).raise_for_status()

    print(f"demo workspace ready: {DEMO_TENANT_NAME} ({DEMO_TENANT_ID})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
