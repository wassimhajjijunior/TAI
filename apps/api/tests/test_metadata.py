import pytest

from src.services.nlp import metadata
from src.services.nlp.metadata import (
  build_metadata,
  extract_budget_candidates,
  extract_category_candidates,
  extract_country_candidates,
  extract_deadline_candidates,
)
from src.services.nlp.models import TextChunk
from src.services.nlp.text_utils import (
  normalize_for_matching,
  normalize_with_offsets,
  quote_around,
)

# Excerpts of the UNDP Tunisia travel tender used in the demo (ITB 2022-01).
COVER = (
  "1 APPEL D’OFFRES Services de voyages pour le compte du PNUD et les agences des Nations Unies en Tunisie "
  "AO no : ITB 2022-01 Projet : Système des Nations Unies Pays : Tunisie Délivré le : 17 mai 2022"
)
DATA_SHEET_CURRENCY = (
  "Not Allowed 8 42 Indemnité forfaitaire Will not be imposed 9 40 Garantie de bonne exécution Not Required "
  "21 10 12 Devise de l’offre Dinar Tunisien 11 31 Date limite de dépôt des demandes d’éclaircissement"
)
DATA_SHEET_DEADLINE = (
  "informations complémentaires à l’appel d’offres et des réponses et éclaircissements demandés Direct "
  "communication to prospective Proposers by email and Posting on the website _____________________ 14 23 "
  "Date limite de dépôt des offres Le lundi 6 juin 2022 à 11h59, Eastern Standard Time"
)
TURNOVER_TABLE = (
  "A titre indicatif le tableau suivant récapitule les compagnies aériennes les plus utilisées par le "
  "système des Nations Unies en Tunisie courant l’année 2021 Chiffre d’affaire en DT Alitalia Air France"
)
BID_SECURITY = "Garantie de soumission : obligatoire, d’un montant de 3000 TND, valable 120 jours."
TRAINING = "Le soumissionnaire assure la formation des agents. La formation est dispensée en français."


def chunks(*texts: str) -> list[TextChunk]:
  return [TextChunk(index=index, text=text) for index, text in enumerate(texts)]


@pytest.fixture(autouse=True)
def no_llm(monkeypatch: pytest.MonkeyPatch) -> None:
  monkeypatch.setattr(metadata, "_groq_api_key", lambda: "")


@pytest.mark.parametrize(
  "text",
  ["Pays : Tunisie", "  Délivré   le\n17 mai ", "ÉLIGIBILITÉ — Côte d’Ivoire", "", "a\t\tb  "],
)
def test_normalize_with_offsets_matches_normalize_for_matching(text: str) -> None:
  normalized, offsets = normalize_with_offsets(text)
  assert normalized == normalize_for_matching(text)
  assert len(offsets) == len(normalized)


def test_quote_around_returns_original_text_with_accents() -> None:
  normalized, offsets = normalize_with_offsets(DATA_SHEET_DEADLINE)
  start = normalized.index("6 juin 2022")
  quote = quote_around(DATA_SHEET_DEADLINE, offsets, start, start + len("6 juin 2022"), before=60)
  assert "Date limite de dépôt des offres Le lundi 6 juin 2022" in quote
  assert quote.startswith("… ")


def test_quote_around_collapses_form_leaders() -> None:
  text = "Sommaire ........................ 13 Date limite de dépôt ____________ 6 juin 2022"
  normalized, offsets = normalize_with_offsets(text)
  start = normalized.index("6 juin")
  quote = quote_around(text, offsets, start, start + 6)
  assert "...." not in quote and "____" not in quote
  assert "Date limite de dépôt … 6 juin 2022" in quote


def test_country_label_wins_over_other_mentions() -> None:
  candidates = extract_country_candidates(chunks(COVER, TURNOVER_TABLE, "Air France, France, France"))
  best = max(candidates, key=lambda candidate: candidate.score)
  assert best.value == "tunisia"
  assert "Pays : Tunisie" in best.evidence_text


def test_french_language_is_not_the_country() -> None:
  assert extract_country_candidates(chunks(TRAINING, "Les offres sont rédigées en français.")) == []


def test_country_without_label_follows_share_of_mentions() -> None:
  candidates = extract_country_candidates(chunks("Prestations en Tunisie.", "Bureaux en Tunisie et au Maroc."))
  best = max(candidates, key=lambda candidate: candidate.score)
  assert best.value == "tunisia"


@pytest.mark.parametrize("text", [TURNOVER_TABLE, BID_SECURITY, DATA_SHEET_CURRENCY])
def test_amounts_without_a_budget_word_are_not_a_budget(text: str) -> None:
  assert extract_budget_candidates(chunks(text)) == []


@pytest.mark.parametrize(
  ("text", "expected"),
  [
    ("Le budget estimé du marché est de 1 200 000 DT hors taxes.", "1200000 DT"),
    ("Budget prévisionnel : 250 000 €", "250000 EUR"),
    ("Montant estimé : 45 000 000 MAD", "45000000 MAD"),
  ],
)
def test_announced_budget_is_read(text: str, expected: str) -> None:
  values = [candidate.value for candidate in extract_budget_candidates(chunks(text))]
  assert expected in values


def test_budget_year_is_rejected_even_with_budget_word() -> None:
  assert extract_budget_candidates(chunks("Budget de l’exercice 2021 DT selon la loi de finances")) == []


def test_category_comes_from_the_opening_pages() -> None:
  candidates = extract_category_candidates(chunks(COVER, TRAINING, TRAINING, "Transport des agents"))
  assert [candidate.value for candidate in candidates] == ["travel"]
  assert "Services de voyages" in candidates[0].evidence_text


def test_category_needs_a_clear_majority_outside_the_opening() -> None:
  assert extract_category_candidates(chunks("Section 1", "Section 2", "Section 3", "Un audit.")) == []


def test_deadline_evidence_quotes_the_date() -> None:
  best = max(extract_deadline_candidates(chunks(DATA_SHEET_DEADLINE)), key=lambda candidate: candidate.score)
  assert best.value == "2022-06-06"
  assert "6 juin 2022" in best.evidence_text


def test_build_metadata_on_the_demo_tender_excerpts() -> None:
  result = build_metadata(
    chunks(COVER, DATA_SHEET_CURRENCY, DATA_SHEET_DEADLINE, TURNOVER_TABLE, BID_SECURITY, TRAINING),
    "fr",
    0.99,
  )
  assert result["deadline"]["value"] == "2022-06-06"
  assert result["budget"]["value"] is None
  assert result["country"]["value"] == "tunisia"
  assert result["category"]["value"] == "travel"


def test_build_metadata_without_signals_says_general_and_unknown() -> None:
  result = build_metadata(chunks("Section 1", "Section 2"), "fr", 0.9)
  assert result["country"]["value"] is None
  assert result["category"]["value"] == "general"
  assert result["budget"]["value"] is None
