from src.services.rag.question_retrieval import (
    document_language,
    is_table_of_contents,
    merge_candidates,
    rerank,
)


def _chunk(position: int, content: str = "texte", similarity: float = 0.5) -> dict[str, object]:
    return {"id": f"c{position}", "position": position, "content": content, "similarity": similarity}


def test_detects_table_of_contents_lines() -> None:
    assert is_table_of_contents("Garantie de soumission ............................ 8 13.")
    assert not is_table_of_contents("Date limite de dépôt des offres Le lundi 6 juin 2022 à 11h59")


def test_reads_language_from_nlp_metadata() -> None:
    assert document_language({"language": {"value": "fr", "confidence": 1.0}}) == "fr"
    assert document_language({"language": "en"}) == "en"
    assert document_language(None) is None


def test_merge_interleaves_by_rank_not_by_raw_similarity() -> None:
    # The rewritten query scores higher across the board; its results must not crowd out
    # the original query's results.
    original = [_chunk(1, similarity=0.60), _chunk(2, similarity=0.59)]
    rewritten = [_chunk(10, similarity=0.90), _chunk(11, similarity=0.89), _chunk(12, similarity=0.88)]

    merged = merge_candidates([original, rewritten], limit=4)

    assert [chunk["position"] for chunk in merged] == [1, 10, 2, 11]


def test_merge_skips_duplicates_and_table_of_contents() -> None:
    toc = _chunk(3, content="Sommaire .................... 4")
    merged = merge_candidates([[toc, _chunk(5)], [_chunk(5), _chunk(6)]], limit=10)

    assert [chunk["position"] for chunk in merged] == [5, 6]


def test_rerank_puts_picks_first_then_fills_in_vector_order() -> None:
    candidates = [_chunk(position) for position in range(6)]

    reranked = rerank("q", candidates, top_k=4, ranked_ids=[4, 99, 4, 2])

    assert [chunk["position"] for chunk in reranked] == [4, 2, 0, 1]


def test_rerank_failure_keeps_vector_order() -> None:
    candidates = [_chunk(position) for position in range(6)]

    assert [chunk["position"] for chunk in rerank("q", candidates, top_k=3, ranked_ids=None)] == [0, 1, 2]
