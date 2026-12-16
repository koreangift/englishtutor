-- Applied to English Tutor. Run once after profiles is provisioned.
begin;
create table public.et_papers (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references public.profiles(user_id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 60),
 folder text not null default '' check(length(folder)<=30),
 grade text not null check(grade in ('중1','중2','중3','고1','고2','고3')),
 level text not null check(level in ('하','중','상','최상')),
 favorite boolean not null default false,
 payload jsonb not null check(jsonb_typeof(payload->'rows')='array' and jsonb_array_length(payload->'rows') between 1 and 300 and octet_length(payload::text)<=1048576),
 qty integer generated always as (jsonb_array_length(payload->'rows')) stored,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index et_papers_owner_date on public.et_papers(owner,updated_at desc);
alter table public.et_papers enable row level security;
revoke all on public.et_papers from public,anon,authenticated;
grant select,delete,insert(title,folder,grade,level,favorite,payload),update(title,folder,grade,level,favorite,payload) on public.et_papers to authenticated;
create policy own_papers on public.et_papers for all to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create function public.et_paper_timestamp() returns trigger language plpgsql set search_path='' as $$begin new.updated_at:=clock_timestamp();return new;end$$;
create trigger et_paper_edit before update on public.et_papers for each row execute function public.et_paper_timestamp();
commit;
