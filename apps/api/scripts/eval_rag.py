"""Retrieval eval: does the chunk holding the answer reach the top-k for each question?

The questions and expected chunk positions were checked by hand against the UN Tunisia
travel-services tender (ITB 01/2022, "LTA Services de voyages", SNU).

Usage (from apps/api, needs the local .env and a processed copy of that tender):
    uv run --no-project --with-requirements requirements.txt python scripts/eval_rag.py <document_id> [--top-k 5] [--baseline]
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.core import document_repository
from src.services.embedding.client import request_embeddings
from src.services.ingestion.constants import DEFAULT_TENANT_ID
from src.services.rag.client import search_similar_chunks
from src.services.rag.question_retrieval import document_language, retrieve_for_question

# (question, positions of the chunks that contain the answer)
EVAL_SET: list[tuple[str, set[int]]] = [
    ("What is the submission deadline?", {227}),
    ("Quelle est la date limite de dépôt des offres ?", {227}),
    ("How long must the offer remain valid?", {223}),
    ("What is the amount of the bid security?", {224}),
    ("In which currency must the offer be submitted?", {225}),
    ("In which language must the offer be written?", {222}),
    ("Where and how must bids be submitted?", {228, 229}),
    ("How will the contract be awarded?", {233, 234, 235, 304}),  # data sheet rows + section I "Attribution de contrat"
    ("What is the duration of the contract?", {234, 258}),
    ("Does the travel agency need IATA accreditation?", {286}),
    ("When does the contract start?", {234}),
]


def _baseline(document_id: str, question: str, top_k: int) -> list[dict[str, object]]:
    embedding = request_embeddings([question])[0]
    return search_similar_chunks(document_id, embedding, top_k)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("document_id")
    parser.add_argument("--top-k", type=int, default=5)
    parser.add_argument("--baseline", action="store_true", help="raw question embedding, no rewrite or filtering")
    args = parser.parse_args()

    document = document_repository.get_document(args.document_id, DEFAULT_TENANT_ID)
    if document is None:
        print(f"document not found: {args.document_id}")
        return 1
    language = document_language(document.metadata)

    hits = 0
    for question, expected in EVAL_SET:
        if args.baseline:
            chunks = _baseline(args.document_id, question, args.top_k)
        else:
            chunks = retrieve_for_question(args.document_id, question, args.top_k, language)
        positions = [int(str(chunk.get("position", -1))) for chunk in chunks]
        hit = bool(expected & set(positions))
        hits += hit
        print(f"{'HIT ' if hit else 'MISS'}  {question:<52} expected={sorted(expected)} got={positions}")

    print(f"\nhit@{args.top_k}: {hits}/{len(EVAL_SET)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
