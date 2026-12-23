# TAI reference

The details behind the [README](../README.md): API routes, data model, configuration, scripts.

## API

Base URL `http://localhost:8100`. Interactive docs at `/docs`.

Every route except `/health` needs a Supabase Auth access token: `Authorization: Bearer <token>`
(the WebSocket takes it as `?access_token=`). The API resolves the caller's workspace from the token;
a record that belongs to another workspace answers **404**, so its existence is not revealed.
Errors are shaped `{"detail": {"message", "code", "field"}}`.

### Workspace
```
GET    /api/v1/me                                         Current user, workspace, role, is_demo
```

### Tenders
```
POST   /api/v1/documents                                  Upload a tender (multipart: file)
GET    /api/v1/documents                                  List the workspace's tenders
GET    /api/v1/documents/{id}                             One tender, with key facts
DELETE /api/v1/documents/{id}                             Delete a tender and everything derived from it
GET    /api/v1/documents/{id}/status                      Pipeline status
GET    /api/v1/documents/{id}/requirements                Extracted requirements
GET    /api/v1/documents/{id}/ocr-artifact                Raw text read from the PDF
WS     /api/v1/live/documents                             Live status updates
```

### Qualification
```
GET    /api/v1/documents/{id}/compliance                  Report: score, verdict, requirements
GET    /api/v1/documents/{id}/compliance/score            Score and GO / REVIEW / NO-GO
POST   /api/v1/documents/{id}/compliance/check            Re-run against the current company profile
PUT    /api/v1/documents/{id}/compliance/{requirement_id} Override one requirement (met / unmet / review)
```

### Company
```
GET    /api/v1/company/profile                            Company profile used for qualification
PUT    /api/v1/company/profile                            Update it
GET    /api/v1/company/annexes                            Supporting documents
POST   /api/v1/company/annexes                            Upload one
```

### Ask
```
POST   /api/v1/rag/query                                  Question about a tender -> answer + cited passages
GET    /api/v1/documents/{id}/rag/history                 Conversation history
DELETE /api/v1/documents/{id}/rag/history                 Clear it
```

### Response drafts and export
```
POST   /api/v1/documents/{id}/responses/generate          Draft a response
GET    /api/v1/documents/{id}/responses                   List drafts
GET    /api/v1/documents/{id}/responses/{rid}             One draft
PUT    /api/v1/documents/{id}/responses/{rid}             Edit it
DELETE /api/v1/documents/{id}/responses/{rid}             Delete it
POST   /api/v1/generate/response                          Draft (generic form)
GET    /api/v1/responses/{rid}                            One draft (generic form)
PATCH  /api/v1/responses/{rid}                            Edit (generic form)
POST   /api/v1/documents/{id}/export                      Render a draft as Word (.docx)
GET    /api/v1/documents/{id}/exports                     List exports
GET    /api/v1/exports/{export_id}/download               Download one
```

### System
```
GET    /health                                            Liveness (no auth)
GET    /api/v1/system/health                              Supabase, RabbitMQ and Redis checks
GET    /api/v1/system/messaging                           Broker connectivity
GET    /api/v1/system/messaging/topology                  Queues and exchanges
GET    /api/v1/system/activity                            Recent activity
```

## Data model

Supabase Postgres with `pgvector`. Migrations live in `infra/supabase/migrations/` (0001 to 0016) and are
applied in order. Row-level security is on for all 13 tables.

| Table | Holds |
|-------|-------|
| `tenants` | One row per company workspace |
| `tenant_members` | Which Supabase Auth user belongs to which workspace (`owner`, `member`, `demo`) |
| `users` | Legacy, kept for compatibility (RLS on, no policy) |
| `documents` | Uploaded tenders: status, key facts (`metadata`), passage count |
| `chunks` | Passages with page, position and `embedding vector(1024)` (HNSW index) |
| `requirements` | Requirements extracted from the tender, with clause, reason and status |
| `compliance_reports` | Score and verdict per tender |
| `company_profiles` | The company facts requirements are checked against |
| `annexes` | Supporting company documents |
| `responses` | Response drafts and their citations |
| `exports` | Word exports and their files |
| `notifications` | Sent e-mails, idempotent on `event_id` |
| `rag_messages` | Ask history |

`current_tenant_id()` returns the caller's workspace for the policies. A trigger on `auth.users`
creates a workspace for every new sign-up, named after the company given at registration.
`match_chunks(document_id, query_embedding, match_count)` is the vector search (cosine distance).

## Configuration

### `apps/api/.env` (template: `apps/api/.env.example`)
| Variable | Purpose |
|----------|---------|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project |
| `MISTRAL_API_KEY` | OCR for scanned pages, and embeddings |
| `EMBEDDING_PROVIDER` | `mistral` (default) or `huggingface` |
| `MISTRAL_EMBEDDING_MODEL` | Default `mistral-embed` (1024 dimensions) |
| `HF_TOKEN`, `LANGCHAIN_EMBEDDING_MODEL` | Only with `EMBEDDING_PROVIDER=huggingface` (`BAAI/bge-m3`) |
| `GROQ_API_KEY` | LLM for requirements, answers, re-ranking and drafts |
| `GROQ_MODEL` | Default `openai/gpt-oss-120b` |
| `LANGCHAIN_GROQ_METADATA_MODEL` | Optional model for key-fact tie-breaks |
| `AUTO_GENERATE_DRAFT` | Draft a response automatically after qualification (off by default) |
| `RABBITMQ_URL`, `REDIS_URL` | Broker and cache |
| `API_ALLOWED_ORIGINS` | Comma-separated CORS origins (no `*`) |
| `WEB_BASE_URL` | Links in e-mails |
| `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`, `NOTIFICATION_RECIPIENT_EMAIL` | Optional e-mail notifications |

### Web app
`NEXT_PUBLIC_*` values are baked in when the web app is built.

| Variable | Where | Purpose |
|----------|-------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | root `.env` (Docker) or `apps/web/.env.local` (dev) | Supabase URL the browser signs in against |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same | Supabase anon key |
| `NEXT_PUBLIC_API_URL` | same | API base URL, default `http://localhost:8100` |
| `NEXT_PUBLIC_DEMO_EMAIL`, `NEXT_PUBLIC_DEMO_PASSWORD` | same | Demo account used by "Try the live app" |

## Scripts (`apps/api/scripts`)

Run from `apps/api` with `uv run --no-project --with-requirements requirements.txt python scripts/<name>.py`.

| Script | What it does |
|--------|--------------|
| `seed_demo.py` | Creates the demo account and its workspace "Atlas Voyages Pro (demo)" |
| `reset_demo.py [--dry-run]` | Keeps the newest analyzed demo tender, deletes the rest, clears Ask history |
| `smoke_test.py tender.pdf` | Signs in, uploads, follows the pipeline to a verdict, asks a question |
| `eval_rag.py` | Retrieval eval: does the passage holding the answer reach the top 5? |
| `refresh_metadata.py --all [--dry-run]` | Recomputes key facts of stored tenders after a rules change |

## Pipeline statuses

```
uploaded
  -> ocr_processing -> ocr_complete
  -> nlp_processing -> nlp_completed
  -> embedding_processing -> embedding_complete
  -> compliance_processing -> compliance_completed      ("Qualified" in the app)
  -> generation_ready -> generation_complete -> export_complete
Any stage can stop at <stage>_failed (ocr_failed, nlp_failed, ...).
```
