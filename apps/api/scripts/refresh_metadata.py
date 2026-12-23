"""Recompute a tender's key facts (deadline, budget, country, category) from its stored passages.

Use it after changing the extraction rules in src/services/nlp/metadata.py, so tenders that were
already analyzed show the new values without being uploaded again. Only documents.metadata changes:
status, passages, requirements and answers are left as they are. The language is kept.

Usage (from apps/api, with the local .env):
    uv run --no-project --with-requirements requirements.txt python scripts/refresh_metadata.py --all [--dry-run]
    uv run --no-project --with-requirements requirements.txt python scripts/refresh_metadata.py --document-id <uuid>
"""

import argparse
import json
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.core.supabase_client import get_supabase_settings
from src.services.nlp.metadata import build_metadata
from src.services.nlp.models import TextChunk

TIMEOUT = 30
FACTS = ("deadline", "budget", "country", "category")


def _language(stored: dict[str, object]) -> tuple[str, float]:
    entry = stored.get("language")
    if isinstance(entry, dict):
        value = entry.get("value")
        confidence = entry.get("confidence")
        return (str(value) if value else "unknown", float(confidence) if isinstance(confidence, (int, float)) else 0.0)
    return "unknown", 0.0


def _value(stored: dict[str, object], key: str) -> object:
    entry = stored.get(key)
    return entry.get("value") if isinstance(entry, dict) else None


def main() -> int:
    parser = argparse.ArgumentParser()
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--document-id", action="append", dest="document_ids")
    target.add_argument("--all", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    settings = get_supabase_settings()
    rest = f"{settings.url.replace('host.docker.internal', 'localhost')}/rest/v1"
    headers = {"apikey": settings.service_role_key, "Authorization": f"Bearer {settings.service_role_key}"}

    params = {"select": "id,filename,metadata", "chunk_count": "gt.0"}
    if args.document_ids:
        params["id"] = f"in.({','.join(args.document_ids)})"
    response = requests.get(f"{rest}/documents", headers=headers, params=params, timeout=TIMEOUT)
    response.raise_for_status()
    documents = response.json()
    if not documents:
        print("No analyzed document matched.")
        return 1

    for document in documents:
        chunk_response = requests.get(
            f"{rest}/chunks",
            headers=headers,
            params={"document_id": f"eq.{document['id']}", "select": "position,content", "order": "position.asc", "limit": "20000"},
            timeout=TIMEOUT,
        )
        chunk_response.raise_for_status()
        chunks = [TextChunk(index=int(row["position"]), text=str(row["content"] or "")) for row in chunk_response.json()]
        stored = document.get("metadata") or {}
        language, confidence = _language(stored)
        refreshed = {**stored, **build_metadata(chunks, language, confidence)}
        refreshed["language"] = stored.get("language", refreshed["language"])

        print(f"\n{document['id']}  {document['filename']}  ({len(chunks)} passages)")
        for key in FACTS:
            print(f"  {key:<9} {json.dumps(_value(stored, key), ensure_ascii=False):<16} -> {json.dumps(_value(refreshed, key), ensure_ascii=False)}")

        if args.dry_run:
            continue
        update = requests.patch(
            f"{rest}/documents",
            headers={**headers, "Content-Type": "application/json", "Prefer": "return=minimal"},
            params={"id": f"eq.{document['id']}"},
            json={"metadata": refreshed},
            timeout=TIMEOUT,
        )
        update.raise_for_status()
        print("  updated")

    if args.dry_run:
        print("\nDry run: nothing was written.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
