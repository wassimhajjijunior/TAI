"""Question-to-chunks retrieval used by RAG Ask.

Three steps over a plain vector search on the raw question:
- the question is also rewritten in the document's language and in tender wording
  ("deadline" -> "date limite de dépôt des offres"), and both versions are searched;
- table-of-contents chunks (dot-leader lines) are dropped: they repeat every section
  title, so they rank high for almost any question but never hold an answer;
- an LLM re-ranks the candidates. Tenders discuss a topic in their instructions but give
  its value in a data sheet of short table rows; vector search ranks the discussion
  first, the re-ranker picks the chunk that holds the value. Measured with
  scripts/eval_rag.py.
"""

import json
import logging
import re

from ..embedding.client import request_embeddings
from .client import search_similar_chunks

logger = logging.getLogger(__name__)

# Chunks are ~250 characters, so 40 candidates stay near 3k tokens for the re-ranker,
# inside Groq's free tier (8k tokens/minute).
CANDIDATE_POOL = 40
_DOT_LEADER = re.compile(r"\.{10,}")

LANGUAGE_NAMES = {"fr": "French", "en": "English", "ar": "Arabic"}

QUERY_REWRITE_PROMPT = (
    "You turn a user's question about a tender document into a search query.\n"
    "Write the query in {language}, using the wording a tender document itself would use "
    "(for example, in French: 'date limite de dépôt des offres', 'durée de validité de l'offre', "
    "'garantie de soumission', 'devise de l'offre').\n"
    "Return only the query: one line, no quotes, no explanation."
)


RERANK_PROMPT = (
    "You select excerpts of a tender document that answer a question.\n"
    "Prefer excerpts that state the actual value (date, amount, duration, name, rule) over "
    "excerpts that only mention the topic or point to another section.\n"
    "Reply with JSON only: {{\"ids\": [<excerpt ids, most useful first, at most {top_k}>]}}"
)


def document_language(metadata: dict[str, object] | None) -> str | None:
    language = (metadata or {}).get("language")
    if isinstance(language, dict):
        language = language.get("value")
    return language if isinstance(language, str) and language else None


def is_table_of_contents(text: str) -> bool:
    return bool(_DOT_LEADER.search(text))


def rewrite_question(question: str, language: str | None) -> str | None:
    """Rewrite the question for search in the document's language; None if the LLM call fails."""
    from langchain_core.messages import HumanMessage, SystemMessage

    from ...core.retry import with_retry
    from ..llm.client import _load_langchain_groq_chat_model

    language_name = LANGUAGE_NAMES.get(language or "", "the same language as the document")
    try:
        chat_model = _load_langchain_groq_chat_model(model=None, temperature=0.0, max_tokens=400)
        response = with_retry(
            lambda: chat_model.invoke(
                [
                    SystemMessage(content=QUERY_REWRITE_PROMPT.format(language=language_name)),
                    HumanMessage(content=question),
                ]
            ),
            what="Groq query rewrite",
            attempts=3,
        )
    except Exception as error:  # noqa: BLE001 - logged, falls back to vector order
        logger.warning("Query rewrite failed, searching with the original question only: %s", error)
        return None
    rewritten = str(getattr(response, "content", "") or "").strip().strip('"').splitlines()
    return rewritten[0].strip() if rewritten and rewritten[0].strip() else None


def _llm_rerank_ids(question: str, candidates: list[dict[str, object]], top_k: int) -> list[int] | None:
    from langchain_core.messages import HumanMessage, SystemMessage

    from ...core.retry import with_retry
    from ..llm.client import _load_langchain_groq_chat_model

    excerpts = "\n\n".join(
        f"[{index}] {' '.join(str(chunk.get('content', '')).split())}" for index, chunk in enumerate(candidates)
    )
    try:
        chat_model = _load_langchain_groq_chat_model(model=None, temperature=0.0, max_tokens=600)
        response = with_retry(
            lambda: chat_model.invoke(
                [
                    SystemMessage(content=RERANK_PROMPT.format(top_k=top_k)),
                    HumanMessage(content=f"Question: {question}\n\nExcerpts:\n{excerpts}"),
                ]
            ),
            what="Groq re-rank",
            attempts=3,
        )
        content = str(getattr(response, "content", "") or "")
        match = re.search(r"\{.*\}", content, re.DOTALL)
        ids = json.loads(match.group(0)).get("ids", []) if match else None
    except Exception as error:  # noqa: BLE001 - logged, falls back to vector order
        logger.warning("Re-rank failed, keeping vector order: %s", error)
        return None
    if not isinstance(ids, list):
        logger.warning("Re-rank returned no id list, keeping vector order")
        return None
    return [int(i) for i in ids if isinstance(i, int) or (isinstance(i, str) and i.isdigit())]


def rerank(
    question: str,
    candidates: list[dict[str, object]],
    top_k: int,
    ranked_ids: list[int] | None,
) -> list[dict[str, object]]:
    """Put the re-ranker's picks first, then fill up to top_k in vector order."""
    if ranked_ids is None:
        return candidates[:top_k]
    picked: list[int] = []
    for index in ranked_ids:
        if 0 <= index < len(candidates) and index not in picked:
            picked.append(index)
    for index in range(len(candidates)):
        if index not in picked:
            picked.append(index)
    return [candidates[index] for index in picked[:top_k]]


def merge_candidates(result_lists: list[list[dict[str, object]]], limit: int) -> list[dict[str, object]]:
    """Interleave the lists by rank (1st of each, then 2nd of each...), skipping duplicates and
    table-of-contents chunks. Similarities from different queries are not comparable: sorting on
    them lets the query whose wording matches the document crowd out the other one."""
    filtered = [
        [chunk for chunk in results if not is_table_of_contents(str(chunk.get("content", "")))]
        for results in result_lists
    ]
    merged: list[dict[str, object]] = []
    seen: set[str] = set()
    for rank in range(max((len(results) for results in filtered), default=0)):
        for results in filtered:
            if rank >= len(results):
                continue
            chunk = results[rank]
            key = str(chunk.get("id") or chunk.get("position"))
            if key not in seen:
                seen.add(key)
                merged.append(chunk)
    return merged[:limit]


def retrieve_for_question(
    document_id: str,
    question: str,
    top_k: int = 5,
    language: str | None = None,
) -> list[dict[str, object]]:
    queries = [question]
    rewritten = rewrite_question(question, language)
    if rewritten and rewritten.casefold() != question.casefold():
        queries.append(rewritten)
        logger.info("RAG query rewrite: %r -> %r", question, rewritten)

    embeddings = request_embeddings(queries)
    result_lists = [search_similar_chunks(document_id, embedding, CANDIDATE_POOL) for embedding in embeddings]
    candidates = merge_candidates(result_lists, CANDIDATE_POOL)
    if len(candidates) <= top_k:
        return candidates
    return rerank(question, candidates, top_k, _llm_rerank_ids(question, candidates, top_k))
