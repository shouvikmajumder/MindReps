begin;
create table public.study_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  title text not null check (length(trim(title)) between 1 and 150),
  coverage_instructions text not null default '' check (length(coverage_instructions)<=4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.study_sets(user_id, updated_at desc);
alter table public.study_sets enable row level security;
create policy own_sets on public.study_sets for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.study_sets to authenticated;

create table public.documents (
  id uuid primary key,
  study_set_id uuid not null references public.study_sets,
  original_filename text not null check (length(original_filename) between 1 and 255),
  file_type text not null check (file_type in ('pdf','txt','docx','pptx')),
  file_size integer not null check (file_size between 1 and 25000000),
  storage_path text not null unique,
  status text not null default 'uploading' check (status in ('uploading','ready','failed')),
  created_at timestamptz not null default now()
);
create index on public.documents(study_set_id);
alter table public.documents enable row level security;
create policy own_documents on public.documents for all to authenticated
  using (exists (select from public.study_sets where id=study_set_id and user_id=auth.uid()))
  with check (exists (select from public.study_sets where id=study_set_id and user_id=auth.uid())
    and storage_path=auth.uid()::text || '/' || study_set_id::text || '/' || id::text);
revoke all on public.documents from anon, authenticated;
grant select, insert, delete, update(status) on public.documents to authenticated;

-- Serialize concurrent reservations before checking both per-set limits.
create function public.touch_study_set() returns trigger language plpgsql
set search_path = '' as $$
begin
  if tg_op='DELETE' then
    update public.study_sets set updated_at=now() where id=old.study_set_id;
    return old;
  end if;
  update public.study_sets set updated_at=now() where id=new.study_set_id;
  if tg_op='INSERT' and exists (
    select from public.documents where study_set_id=new.study_set_id
    having count(*) >= 10 or sum(file_size)+new.file_size > 100000000
  ) then
    raise check_violation using message='Study set limit reached';
  end if;
  return new;
end $$;
create trigger check_set before insert or update or delete on public.documents
  for each row execute function public.touch_study_set();

insert into storage.buckets(id,name,public,file_size_limit)
values ('study-materials','study-materials',false,25000000);
create policy read_materials on storage.objects for select to authenticated
  using (bucket_id='study-materials' and (storage.foldername(name))[1]=auth.uid()::text);
create policy add_materials on storage.objects for insert to authenticated
  with check (bucket_id='study-materials' and exists (
    select from public.documents d where d.storage_path=name and d.status='uploading'
  ));
create policy remove_materials on storage.objects for delete to authenticated
  using (bucket_id='study-materials' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
