from src.core.company_profile import format_company_profile
from src.services.compliance.requirements_ai import (
    ExtractedRequirement,
    _parse_requirements,
    score_requirements,
    select_requirement_excerpts,
)


def _req(status: str, mandatory: bool = False, category: str = "technical") -> ExtractedRequirement:
    return ExtractedRequirement(
        text=f"req {status} {mandatory} {category}",
        category=category,
        clause="",
        excerpt=None,
        mandatory=mandatory,
        status=status,
        reason="",
    )


def test_selects_requirement_chunks_in_document_order() -> None:
    chunks = [
        {"position": 0, "content": "Introduction et contexte général du projet."},
        {"position": 1, "content": "Le soumissionnaire doit fournir une attestation ISO 9001 obligatoire."},
        {"position": 2, "content": "Chiffre d'affaires minimum exigé : 5 millions MAD."},
    ]
    selected = select_requirement_excerpts(chunks)
    assert [position for position, _ in selected] == [1, 2]


def test_selection_respects_the_character_budget() -> None:
    chunks = [{"position": i, "content": "must provide " + "x" * 900} for i in range(10)]
    selected = select_requirement_excerpts(chunks, char_budget=2_000)
    assert sum(len(content) for _, content in selected) <= 2_000
    assert len(selected) == 2


def test_parse_drops_invalid_items_and_unknown_excerpts() -> None:
    raw = {
        "requirements": [
            {"text": "ISO 9001", "category": "legal", "excerpt": 3, "mandatory": True, "status": "met"},
            {"text": "iso 9001", "status": "met"},
            {"text": "", "status": "met"},
            {"text": "Turnover", "category": "weird", "excerpt": "E99", "status": "maybe"},
            "not a dict",
        ]
    }
    parsed = _parse_requirements(raw, valid_excerpts={3})
    assert [r.text for r in parsed] == ["ISO 9001", "Turnover"]
    assert parsed[0].excerpt == 3 and parsed[0].mandatory
    assert parsed[1].category == "other"
    assert parsed[1].status == "unknown"
    assert parsed[1].excerpt is None


def test_parse_returns_empty_for_garbage() -> None:
    assert _parse_requirements(None, set()) == []
    assert _parse_requirements({"requirements": "nope"}, set()) == []


def test_unmet_mandatory_requirement_is_no_go() -> None:
    score, recommendation = score_requirements([_req("met"), _req("unmet", mandatory=True)])
    assert recommendation == "not_eligible"
    assert score == round(1 * 100 / 3, 1)


def test_all_met_is_eligible_even_with_documents_to_confirm() -> None:
    requirements = [_req("met", mandatory=True), _req("unknown", mandatory=True, category="administrative")]
    assert score_requirements(requirements) == (100.0, "eligible")


def test_unknown_mandatory_capability_needs_review() -> None:
    requirements = [_req("met"), _req("unknown", mandatory=True, category="financial")]
    assert score_requirements(requirements)[1] == "review_required"


def test_nothing_checkable_needs_review() -> None:
    assert score_requirements([_req("unknown")]) == (None, "review_required")
    assert score_requirements([]) == (None, "review_required")


def test_profile_formatting_skips_empty_fields() -> None:
    text = format_company_profile({"name": "Acme", "certifications": ["ISO 9001", " "], "website": ""})
    assert text == "Company name: Acme\nCertifications: ISO 9001"
    assert format_company_profile(None) == ""
