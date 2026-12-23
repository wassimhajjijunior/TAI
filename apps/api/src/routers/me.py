from ..core.auth import CurrentTenant

ME_ENDPOINTS = ["GET /api/v1/me"]


def get_me(tenant: CurrentTenant) -> dict[str, object]:
    """The signed-in user and the company workspace they belong to."""
    return {
        "user": {"id": tenant.user_id, "email": tenant.email},
        "tenant": {"id": tenant.tenant_id, "name": tenant.tenant_name},
        "role": tenant.role,
        "is_demo": tenant.is_demo,
    }


ME_ROUTES = [
    ("GET", "/me", get_me),
]
