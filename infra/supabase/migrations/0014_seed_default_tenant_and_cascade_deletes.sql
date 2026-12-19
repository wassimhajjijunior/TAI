-- Default tenant used by the API until authentication provides a real tenant.
insert into tenants (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Demo Company')
on conflict (id) do nothing;

-- Deleting a document removes everything derived from it.
alter table chunks
  drop constraint if exists chunks_document_id_fkey,
  add constraint chunks_document_id_fkey
    foreign key (document_id) references documents(id) on delete cascade;

alter table requirements
  drop constraint if exists requirements_document_id_fkey,
  add constraint requirements_document_id_fkey
    foreign key (document_id) references documents(id) on delete cascade;

alter table compliance_reports
  drop constraint if exists compliance_reports_document_id_fkey,
  add constraint compliance_reports_document_id_fkey
    foreign key (document_id) references documents(id) on delete cascade;

alter table notifications
  drop constraint if exists notifications_document_id_fkey,
  add constraint notifications_document_id_fkey
    foreign key (document_id) references documents(id) on delete cascade;

alter table responses
  drop constraint if exists responses_document_id_fkey,
  add constraint responses_document_id_fkey
    foreign key (document_id) references documents(id) on delete cascade;

alter table exports
  drop constraint if exists exports_document_id_fkey,
  add constraint exports_document_id_fkey
    foreign key (document_id) references documents(id) on delete cascade;

alter table exports
  drop constraint if exists exports_response_id_fkey,
  add constraint exports_response_id_fkey
    foreign key (response_id) references responses(id) on delete cascade;
