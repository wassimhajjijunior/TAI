-- Q&A history for the "Ask" assistant, one thread per document.
create table if not exists rag_messages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists rag_messages_document_id_idx
  on rag_messages(document_id, created_at);
