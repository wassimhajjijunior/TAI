"""Turn the stored company profile into plain text an LLM can reason about."""

from collections.abc import Mapping

PROFILE_FIELDS: tuple[tuple[str, str], ...] = (
    ("name", "Company name"),
    ("description", "Description"),
    ("sectors", "Activity sectors"),
    ("experience", "Years of experience"),
    ("annual_revenue", "Annual revenue"),
    ("team_size", "Technical team size"),
    ("certifications", "Certifications"),
    ("references", "Past references / similar projects"),
    ("address", "Address"),
    ("website", "Website"),
    ("contact_email", "Contact email"),
    ("contact_phone", "Contact phone"),
)


def _as_text(value: object) -> str:
    if isinstance(value, list):
        return ", ".join(str(item).strip() for item in value if str(item).strip())
    if value is None:
        return ""
    return str(value).strip()


def format_company_profile(profile: Mapping[str, object] | None) -> str:
    """Return one 'Label: value' line per filled field, or "" when the profile is empty."""
    if not profile:
        return ""
    lines: list[str] = []
    for key, label in PROFILE_FIELDS:
        text = _as_text(profile.get(key))
        if text:
            lines.append(f"{label}: {text}")
    return "\n".join(lines)
