<div align="center">

# TAI · Tender intelligence

**Know if a tender is worth bidding on, before you read it.**

Upload a tender PDF. About 40 seconds later, TAI has read every page, pulled out the tender's own
requirements, checked each one against your company, and given you a GO / NO-GO verdict with the
clause behind every line.

[![CI](https://github.com/wassimhajjijunior/TAI/actions/workflows/ci.yml/badge.svg)](https://github.com/wassimhajjijunior/TAI/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![FastAPI](https://img.shields.io/badge/FastAPI-009688)
![Supabase](https://img.shields.io/badge/Supabase-pgvector%20%2B%20Auth%20%2B%20RLS-3ECF8E)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-8%20workers-FF6600)

![TAI landing page](docs/screenshots/landing.png)

</div>

---

## The problem

A bid team gets a 50-page tender, in French, full of legal clauses. Someone spends a day reading it
to find out whether the company can even bid. Often the answer is hidden on page 31: a registration
requirement, a turnover threshold, a certification the company doesn't have.

TAI does that first read for them, and shows its work.

## What happened on a real tender

The demo runs on a public UNDP tender: **travel services for the United Nations agencies in Tunisia**,
48 pages, in French. The bidder is a fictional travel agency, Atlas Voyages Pro, based in Rabat, Morocco.

| Time | What TAI did |
|-----:|--------------|
| 0 s | PDF received |
| +6 s | Text extracted (digital pages read locally, only scans go to OCR) |
| +9 s | Split into **424 passages**, language detected: French |
| +33 s | All passages embedded for search |
| **+39 s** | **19 requirements** extracted and checked: **5 met, 1 blocking, 13 to confirm** |

**Verdict: NO-GO.** The tender requires the supplier to be legally registered in Tunisia
(*"Le fournisseur doit être enregistré juridiquement en Tunisie…"*), and the company is registered in
Morocco. A human would find that on a full read; TAI found it in under a minute and cited the clause.

![Qualification: 19 requirements, each with its clause and the reason for its status](docs/screenshots/qualification.png)

## What you can do with it

- **Qualify a tender.** The requirements come from the tender itself, not from a fixed checklist.
  Each one gets *met*, *unmet* or *to confirm*, with the clause it comes from and a one-line reason.
  One unmet mandatory requirement means NO-GO. You can override any line and the score updates.
- **Ask it questions, in English, about a French tender.** Every answer quotes the passage it comes
  from, so you can check it in seconds.
- **See the key facts at a glance.** Deadline, budget, country and sector, each with the sentence
  that proves it, or *"Not stated in the tender"* rather than a guess.
- **Draft the response.** A first draft built from the tender, your company profile and the
  requirements. Missing facts become `[TO COMPLETE]`, never invented. Export it to Word.
- **Work in your own workspace.** Each company signs up into a private workspace; nobody else can see
  its tenders. A public guided tour and a one-click demo workspace let anyone try it without signing up.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/ask.png" alt="Ask in English about a French tender, with the cited passage"></td>
    <td width="50%"><img src="docs/screenshots/requirements.png" alt="Requirements checked against the company, with reasons"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/key-facts.png" alt="Key facts, each with the passage that proves it"></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    W["Web app<br/>Next.js 16"] -- "REST + Supabase JWT" --> A["API<br/>FastAPI"]
    A -- "document_uploaded" --> MQ[("RabbitMQ")]
    MQ --> OCR["OCR<br/>pypdf, Mistral OCR for scans"]
    OCR --> NLP["NLP<br/>passages, language, key facts"]
    NLP --> EMB["Embedding<br/>Mistral, 1024-d"]
    EMB --> CMP["Compliance<br/>LLM requirements + verdict"]
    CMP --> NOT["Notification"]
    A <--> DB[("Supabase<br/>Postgres + pgvector<br/>Auth + row-level security")]
    OCR & NLP & EMB & CMP --> DB
```

The API never does the slow work itself. An upload publishes an event; eight workers (OCR, NLP,
embedding, compliance, notification, RAG, LLM, export) each consume one step and publish the next.
The web app follows each stage as it completes.

## Engineering decisions worth a look

**Retrieval that finds the answer, not the paragraph that talks about it.** Plain vector search put the
passage holding the answer in the top 5 for **4 of 11** test questions. Tenders discuss each topic at
length in their instructions but give the actual value in a data sheet of short table rows, and search
ranked the discussion first: *"What is the submission deadline?"* found no date. Three changes brought
it to **10 of 11**: the question is rewritten in the document's language, table-of-contents passages are
dropped, and an LLM re-ranks 40 candidates, preferring passages that state a value.
The eval is a script in the repo (`apps/api/scripts/eval_rag.py`), so every change is measured.

**Workspaces isolated twice.** The API resolves the caller's workspace from the Supabase Auth token on
every request, and Postgres row-level security enforces the same rule underneath, on all 13 tables. A
tender from another workspace answers 404, not 403, so its existence isn't revealed either.

**Grounded or silent.** Answers cite their passage, drafts mark unknowns `[TO COMPLETE]`, and key facts
show the sentence they come from. When the tender doesn't state a budget, TAI says so instead of
picking the nearest number (an earlier version reported a year as the budget; there's a test for it now).

**Built to run on free tiers.** Digital PDFs are read locally and only scanned pages go to paid OCR.
Language analysis used to make a translation call and an LLM call for every passage, about 850 calls and
**5.6 minutes** on a 150-page tender, and nothing downstream used their output. Without them it takes
**about 3 seconds**.
LLM calls fit Groq's free limit of 8,000 tokens per minute, with retries and backoff.

## Tech stack

| | |
|---|---|
| **Web** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui |
| **API** | FastAPI, Pydantic, Python 3.11 |
| **AI** | Groq `openai/gpt-oss-120b` (requirements, answers, re-ranking, drafts) · Mistral `mistral-embed` (embeddings) · Mistral OCR (scans) |
| **Data** | Supabase: Postgres, pgvector (HNSW), Auth, row-level security |
| **Pipeline** | RabbitMQ, Redis, 8 Python workers |
| **Delivery** | Docker Compose, GitHub Actions (tests, lint, type-check, production build) |

## Run it locally

You need Docker, Node 20+, [uv](https://docs.astral.sh/uv/), a Supabase instance (self-hosted Docker,
the Supabase CLI, or a cloud project) and two API keys: **Mistral** and **Groq**.

**1. Database.** Apply the migrations in `infra/supabase/migrations/` in order, 0001 to 0016. Run 0016
as the table owner, in one transaction:

```bash
psql "$DATABASE_URL" -1 -f infra/supabase/migrations/0016_multi_tenant_auth.sql   # as supabase_admin
```

**2. Configuration.**
- `apps/api/.env` from `apps/api/.env.example`: Supabase URL and keys, `MISTRAL_API_KEY`, `GROQ_API_KEY`.
- Root `.env`: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. They are baked into the
  web image at build time, so set them before building.

**3. Start everything.**

```bash
docker compose up --build -d
```

**4. Create the demo workspace.**

```bash
cd apps/api
uv run --no-project --with-requirements requirements.txt python scripts/seed_demo.py
```

Open **http://localhost:3000**. Click **Try the live app** (demo account `demo@example.com` /
`tai-demo-2026`), or create your own workspace and upload any tender PDF.

| Service | URL |
|---------|-----|
| Web app | http://localhost:3000 |
| API and its docs | http://localhost:8100/docs |
| RabbitMQ console | http://localhost:15672 |

### Tests

```bash
cd apps/api && uvx --with-requirements requirements.txt --with httpx pytest -q   # 53 tests
npm run typecheck:web && npm run build:web
```

CI runs both on every push.

## Project layout

```
apps/
  api/            FastAPI app, the 8 pipeline workers, scripts (seed, reset, smoke test, eval)
    src/routers/    HTTP only
    src/services/   ocr, nlp, embedding, compliance, rag, llm, export, notification, ingestion
    src/core/       auth, tenant access, repository, messaging, storage
  web/            Next.js app: landing, guided demo, auth, onboarding, dashboard
infra/supabase/   SQL migrations 0001-0016
docs/             reference and screenshots
```

API routes, data model, configuration and scripts are documented in [docs/REFERENCE.md](docs/REFERENCE.md).

## Known limitations

TAI is a working end-to-end product, built and run locally. What it doesn't do yet:

- **It isn't deployed publicly.** It runs on Docker Compose on one machine.
- **The shared demo workspace can be edited** by visitors; `scripts/reset_demo.py` puts it back.
- **Password-reset e-mails** need SMTP configured on Supabase.
- **1 of the 11 retrieval test questions still misses**: the answer sits in one row of a data-sheet
  table. Splitting tables row by row is the planned fix.
- **Key facts are rule-based** and recognize a fixed list of countries and sectors.
- **Response drafts and the Word export work, but haven't been tuned** for quality.
- **One tender at a time** on Groq's free tier.
- **Migrations are applied by hand**, and the browser walkthroughs aren't in CI yet.

## Author

**Wassim Hajji** · [GitHub](https://github.com/wassimhajjijunior) · [LinkedIn](https://linkedin.com/in/hajji-wassim)
