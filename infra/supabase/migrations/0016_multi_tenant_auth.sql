-- 0016: real multi-tenancy.
-- Apply as the table owner, in one transaction (self-hosted Supabase):
--   docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -1 < 0016_multi_tenant_auth.sql
-- Each Supabase Auth user belongs to exactly one tenant (company workspace).
-- * Sign-up creates the user's tenant (named after the company they typed) and makes them its owner.
-- * An admin can instead attach a user to an existing tenant by setting app_metadata.tenant_id
--   (app_metadata is writable only with the service role; used for the shared demo account).
-- * Row-level security limits every table to the caller's tenant. The backend workers use the
--   service role, which bypasses RLS; the API checks the tenant itself on every request.

create table if not exists tenant_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid not null references tenants (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'member', 'demo')),
  created_at timestamptz not null default now()
);

create index if not exists tenant_members_tenant_id_idx on tenant_members (tenant_id);

-- The tenant of the signed-in user, for RLS policies. security definer so policies can read
-- tenant_members without needing their own policy on it.
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id from public.tenant_members where user_id = auth.uid()
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_tenant_id uuid;
  company_name text;
begin
  if exists (select 1 from public.tenant_members where user_id = new.id) then
    return new;
  end if;

  if new.raw_app_meta_data ? 'tenant_id' then
    insert into public.tenant_members (user_id, tenant_id, role)
    values (
      new.id,
      (new.raw_app_meta_data ->> 'tenant_id')::uuid,
      coalesce(new.raw_app_meta_data ->> 'role', 'member')
    );
    return new;
  end if;

  company_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'company_name'), ''),
    split_part(new.email, '@', 1)
  );
  insert into public.tenants (id, name) values (gen_random_uuid(), company_name)
  returning id into new_tenant_id;
  insert into public.tenant_members (user_id, tenant_id, role) values (new.id, new_tenant_id, 'owner');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Row-level security ------------------------------------------------------------------------

alter table tenants enable row level security;
drop policy if exists tenants_own_tenant on tenants;
create policy tenants_own_tenant on tenants
  for select to authenticated
  using (id = public.current_tenant_id());

alter table tenant_members enable row level security;
drop policy if exists tenant_members_own_row on tenant_members;
create policy tenant_members_own_row on tenant_members
  for select to authenticated
  using (user_id = auth.uid());

-- Legacy table, unused by the code: RLS on with no policy means no access outside the service role.
alter table users enable row level security;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'documents', 'company_profiles', 'annexes', 'notifications', 'exports', 'compliance_reports'
  ]
  loop
    execute format('alter table %I enable row level security', table_name);
    execute format('drop policy if exists %I on %I', table_name || '_tenant_isolation', table_name);
    execute format(
      'create policy %I on %I for all to authenticated
         using (tenant_id = public.current_tenant_id())
         with check (tenant_id = public.current_tenant_id())',
      table_name || '_tenant_isolation', table_name
    );
  end loop;

  -- Child tables have no tenant_id: they belong to the tenant of their document.
  foreach table_name in array array['chunks', 'requirements', 'responses', 'rag_messages']
  loop
    execute format('alter table %I enable row level security', table_name);
    execute format('drop policy if exists %I on %I', table_name || '_tenant_isolation', table_name);
    execute format(
      'create policy %I on %I for all to authenticated
         using (exists (
           select 1 from public.documents d
           where d.id = %I.document_id and d.tenant_id = public.current_tenant_id()))
         with check (exists (
           select 1 from public.documents d
           where d.id = %I.document_id and d.tenant_id = public.current_tenant_id()))',
      table_name || '_tenant_isolation', table_name, table_name, table_name
    );
  end loop;
end;
$$;
