import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from src.core import access, auth, document_repository
from src.core.document_repository import TenantMembership
from src.routers.me import get_me

TENANT_A = "aaaaaaaa-0000-0000-0000-000000000001"
TENANT_B = "bbbbbbbb-0000-0000-0000-000000000002"
USERS = {
    "token-a": {"id": "user-a", "email": "a@example.com"},
    "token-b": {"id": "user-b", "email": "b@example.com"},
}
MEMBERSHIPS = {
    "user-a": TenantMembership(tenant_id=TENANT_A, tenant_name="Company A", role="owner"),
    "user-b": TenantMembership(tenant_id=TENANT_B, tenant_name="Demo Co", role="demo"),
}


@pytest.fixture(autouse=True)
def fake_supabase(monkeypatch: pytest.MonkeyPatch) -> dict[str, int]:
    calls = {"auth": 0}
    auth.clear_token_cache()

    def fetch_user(token: str) -> dict[str, object]:
        calls["auth"] += 1
        if token not in USERS:
            raise HTTPException(status_code=401, detail={"message": "expired", "code": "invalid_token", "field": None})
        return USERS[token]

    monkeypatch.setattr(auth, "_fetch_auth_user", fetch_user)
    monkeypatch.setattr(document_repository, "get_tenant_membership", MEMBERSHIPS.get)
    return calls


@pytest.fixture
def client() -> TestClient:
    app = FastAPI()
    app.add_api_route("/me", get_me, methods=["GET"])
    return TestClient(app)


def test_missing_token_is_rejected(client: TestClient) -> None:
    response = client.get("/me")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "missing_token"


def test_invalid_token_is_rejected(client: TestClient) -> None:
    response = client.get("/me", headers={"Authorization": "Bearer nope"})
    assert response.status_code == 401


def test_me_returns_the_callers_workspace(client: TestClient) -> None:
    body = client.get("/me", headers={"Authorization": "Bearer token-b"}).json()
    assert body["tenant"] == {"id": TENANT_B, "name": "Demo Co"}
    assert body["is_demo"] is True


def test_token_lookup_is_cached(client: TestClient, fake_supabase: dict[str, int]) -> None:
    for _ in range(3):
        client.get("/me", headers={"Authorization": "Bearer token-a"})
    assert fake_supabase["auth"] == 1


def test_user_without_membership_gets_a_workspace(monkeypatch: pytest.MonkeyPatch) -> None:
    created: list[tuple[str, str]] = []
    monkeypatch.setattr(document_repository, "get_tenant_membership", lambda _user_id: None)

    def create(user_id: str, company: str) -> TenantMembership:
        created.append((user_id, company))
        return TenantMembership(tenant_id="new-tenant", tenant_name=company, role="owner")

    monkeypatch.setattr(document_repository, "create_tenant_for_user", create)
    context = auth.tenant_from_token("token-a")
    assert context.tenant_id == "new-tenant"
    assert created == [("user-a", "a")]


def test_other_tenants_document_looks_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    owned = {("doc-1", TENANT_A)}
    monkeypatch.setattr(
        document_repository, "get_document", lambda doc_id, tenant_id: object() if (doc_id, tenant_id) in owned else None
    )
    tenant_b = auth.tenant_from_token("token-b")
    with pytest.raises(HTTPException) as error:
        access.require_document("doc-1", tenant_b)
    assert error.value.status_code == 404


def test_other_tenants_export_looks_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(document_repository, "get_export", lambda _id: {"id": "exp-1", "document_id": "doc-1"})
    monkeypatch.setattr(
        document_repository, "get_document", lambda doc_id, tenant_id: object() if tenant_id == TENANT_A else None
    )
    assert access.require_export("exp-1", auth.tenant_from_token("token-a"))["id"] == "exp-1"
    with pytest.raises(HTTPException) as error:
        access.require_export("exp-1", auth.tenant_from_token("token-b"))
    assert error.value.status_code == 404
    assert error.value.detail["message"] == "Export not found"


@pytest.mark.parametrize("header", [None, "", "Basic abc", "Bearer ", "bearer"])
def test_malformed_authorization_header(header: str | None) -> None:
    with pytest.raises(HTTPException) as error:
        auth.bearer_token(header)
    assert error.value.status_code == 401
