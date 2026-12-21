"""Put the shared demo workspace back in a clean state.

Keeps the most recent fully analyzed tender (and its requirements, passages and answers), deletes
every other document of the demo tenant (their chunks, drafts and exports cascade), and clears the
Ask history so the next visitor starts fresh. The company profile is left as is.

Usage (from apps/api, with the local .env):
    uv run --no-project --with-requirements requirements.txt python scripts/reset_demo.py [--dry-run]
"""

import argparse
import os
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.core.supabase_client import get_supabase_settings

DEMO_TENANT_ID = os.getenv("DEMO_TENANT_ID", "00000000-0000-0000-0000-000000000001")
ANALYZED_STATUSES = {"compliance_completed", "generation_complete", "generation_ready", "export_complete"}
TIMEOUT = 15


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    settings = get_supabase_settings()
    rest = f"{settings.url.replace('host.docker.internal', 'localhost')}/rest/v1"
    headers = {"apikey": settings.service_role_key, "Authorization": f"Bearer {settings.service_role_key}"}

    response = requests.get(
        f"{rest}/documents",
        headers=headers,
        params={"tenant_id": f"eq.{DEMO_TENANT_ID}", "select": "id,filename,status,created_at", "order": "created_at.desc"},
        timeout=TIMEOUT,
    )
    response.raise_for_status()
    documents = response.json()

    keep = next((doc for doc in documents if doc["status"] in ANALYZED_STATUSES), None)
    if keep is None:
        print("No analyzed tender in the demo workspace; nothing kept. Upload one and run this again.")
    else:
        print(f"keep    {keep['id']}  {keep['filename']}")

    for doc in documents:
        if keep is not None and doc["id"] == keep["id"]:
            continue
        print(f"delete  {doc['id']}  {doc['filename']}  ({doc['status']})")
        if not args.dry_run:
            requests.delete(f"{rest}/documents", headers=headers, params={"id": f"eq.{doc['id']}"}, timeout=TIMEOUT).raise_for_status()

    if keep is not None and not args.dry_run:
        requests.delete(
            f"{rest}/rag_messages", headers=headers, params={"document_id": f"eq.{keep['id']}"}, timeout=TIMEOUT
        ).raise_for_status()
        print("cleared Ask history")

    print("dry run, nothing changed" if args.dry_run else "demo workspace reset")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
