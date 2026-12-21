"""End-to-end smoke test: upload a tender PDF and follow it through the pipeline.

Usage (API must be running):
    python apps/api/scripts/smoke_test.py path/to/tender.pdf [--api http://localhost:8100]
        [--email demo@example.com --password tai-demo-2026]

Signs in through Supabase Auth first (SUPABASE_URL / SUPABASE_ANON_KEY from apps/api/.env), so the
document lands in that user's workspace. Defaults to the shared demo account.

Uses only the standard library, so it runs without installing anything.
"""

import argparse
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.core.env import load_local_env_if_present

_auth_headers: dict[str, str] = {}

DONE_STATUSES = {"compliance_completed", "generation_complete", "export_complete"}
TIMEOUT_SECONDS = 600
POLL_SECONDS = 3


def _request(method: str, url: str, body: bytes | None = None, headers: dict[str, str] | None = None) -> dict:
    request = urllib.request.Request(url, data=body, method=method, headers={**_auth_headers, **(headers or {})})
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")
        raise SystemExit(f"FAIL  {method} {url} -> HTTP {error.code}: {detail}") from None
    except urllib.error.URLError as error:
        raise SystemExit(f"FAIL  cannot reach {url}: {error.reason}. Is the API running?") from None


def _upload(api: str, pdf: Path) -> dict:
    boundary = uuid.uuid4().hex
    content_type = mimetypes.guess_type(pdf.name)[0] or "application/pdf"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{pdf.name}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode() + pdf.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
    headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
    return _request("POST", f"{api}/api/v1/documents", body, headers)


def _sign_in(email: str, password: str) -> None:
    load_local_env_if_present()
    supabase_url = os.getenv("SUPABASE_URL", "http://localhost:8000").replace("host.docker.internal", "localhost")
    anon_key = os.getenv("SUPABASE_ANON_KEY", "")
    if not anon_key:
        raise SystemExit("FAIL  SUPABASE_ANON_KEY is not set (apps/api/.env)")
    session = _request(
        "POST",
        f"{supabase_url.rstrip('/')}/auth/v1/token?grant_type=password",
        json.dumps({"email": email, "password": password}).encode(),
        {"Content-Type": "application/json", "apikey": anon_key},
    )
    _auth_headers["Authorization"] = f"Bearer {session['access_token']}"
    print(f"signed in: {email}")


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # answers contain non-cp1252 characters on Windows consoles
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--api", default="http://localhost:8100")
    parser.add_argument("--email", default=os.getenv("SMOKE_EMAIL", "demo@example.com"))
    parser.add_argument("--password", default=os.getenv("SMOKE_PASSWORD", "tai-demo-2026"))
    args = parser.parse_args()
    api = args.api.rstrip("/")
    _sign_in(args.email, args.password)

    if not args.pdf.is_file():
        print(f"FAIL  file not found: {args.pdf}")
        return 1

    health = _request("GET", f"{api}/api/v1/system/health")
    print(f"health: {json.dumps(health.get('checks', health))}")
    if health.get("status") != "ok":
        print("WARN  system health is degraded; the pipeline may not complete")

    document = _upload(api, args.pdf)["document"]
    document_id = document["id"]
    print(f"uploaded: {document_id} ({args.pdf.name})")

    status = document["status"]
    print(f"  status: {status}")
    started = time.monotonic()
    while status not in DONE_STATUSES and not status.endswith("failed"):
        if time.monotonic() - started > TIMEOUT_SECONDS:
            print(f"FAIL  stuck at '{status}' after {TIMEOUT_SECONDS}s. Check that worker's logs.")
            return 1
        time.sleep(POLL_SECONDS)
        new_status = _request("GET", f"{api}/api/v1/documents/{document_id}/status")["status"]
        if new_status != status:
            status = new_status
            print(f"  status: {status}  (+{int(time.monotonic() - started)}s)")

    if status.endswith("failed"):
        print(f"FAIL  pipeline failed at '{status}'. Check that worker's logs.")
        return 1

    compliance = _request("GET", f"{api}/api/v1/documents/{document_id}/compliance/score")
    print(
        f"compliance: score={compliance.get('eligibility_score')} "
        f"met={compliance.get('met_requirements')}/{compliance.get('total_requirements')} "
        f"go_no_go={compliance.get('go_no_go')}"
    )

    answer = _request(
        "POST",
        f"{api}/api/v1/rag/query",
        json.dumps({"document_id": document_id, "query": "What is the submission deadline?"}).encode(),
        {"Content-Type": "application/json"},
    )
    print(f"rag answer: {answer.get('answer', '')[:300]}")
    print(f"rag sources: {answer.get('total_results', 0)}")

    print(f"\nPASS  document {document_id} reached '{status}'")
    return 0


if __name__ == "__main__":
    sys.exit(main())
