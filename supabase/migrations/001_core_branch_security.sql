create table public.branches(id smallint primary key, name text not null unique);
insert into public.branches values (1,'Bahria Town'),(2,'Johar Town'),(3,'Awaisia Colony'),(4,'Allama Iqbal Town'),(5,'Model Town'),(6,'Defence H Block'),(7,'Gulberg Main Market'),(8,'Shalamar');
create table public.invites(branch_id smallint primary key references public.branches, code text not null unique default replace(gen_random_uuid()::text,'-',''));
insert into public.invites(branch_id) select id from public.branches;
create table public.members(user_id uuid primary key references auth.users on delete cascade, email text not null, branch_id smallint unique references public.branches, is_admin boolean not null default false, approved boolean not null default false);
create table public.mailboxes(branch_id smallint primary key references public.branches, email text not null, token_enc text not null, last_synced_at timestamptz, error text);
create table public.claims(id uuid primary key default gen_random_uuid(), branch_id smallint not null references public.branches, claim_no text not null unique check (claim_no ~ '^\d{6}HI\d{6}$'), claim_date date not null, amount numeric(14,2), folio text, employee_name text, patient_name text, employee_cnic text, patient_cnic text, warnings text[] not null default '{}', corrected text[] not null default '{}', updated_at timestamptz not null default now());
create index on public.claims(branch_id, claim_date desc);
create table public.emails(branch_id smallint not null references public.branches, message_id text not null, claim_id uuid references public.claims, sender text not null, subject text not null default '', sent_at timestamptz not null, kind text not null, extracted jsonb not null default '{}', status text not null, error text, attempts int not null default 1, primary key(branch_id,message_id));
create table public.portal_status(claim_no text primary key, portal_account smallint, portal_list text, portal_status text, approved_amount numeric, bill_amount numeric, paid_amount numeric, cheque_no text, bunch_no text, checked_at timestamptz not null default now());

create function public.is_admin() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.members where user_id=auth.uid() and is_admin and approved) $$;
create function public.my_branch() returns smallint language sql stable security definer set search_path='' as
$$ select branch_id from public.members where user_id=auth.uid() and approved $$;

create function public.join_branch(p_code text) returns void language plpgsql security definer set search_path='' as $$
declare b smallint;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select branch_id into b from public.invites where code=p_code;
  if b is null then raise exception 'This invite link is not valid. Ask for a new one.'; end if;
  if exists(select 1 from public.members where branch_id=b and user_id<>auth.uid()) then raise exception 'This branch already has a user.'; end if;
  insert into public.members(user_id,email,branch_id) values(auth.uid(),auth.jwt()->>'email',b) on conflict (user_id) do nothing;
end $$;
create function public.review_member(p_user uuid, p_approve boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode='42501'; end if;
  if p_approve then update public.members set approved=true where user_id=p_user;
  else delete from public.members where user_id=p_user and not is_admin; end if;
end $$;
create function public.invite_codes() returns table(branch_id smallint, code text) language sql stable security definer set search_path='' as
$$ select i.branch_id, i.code from public.invites i where public.is_admin() $$;

do $$ declare t text; begin
  foreach t in array array['branches','invites','members','mailboxes','claims','emails','portal_status'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
grant select on public.branches, public.members, public.claims, public.emails, public.portal_status to authenticated;
grant select(branch_id,email,last_synced_at,error) on public.mailboxes to authenticated;
create policy r on public.branches for select to authenticated using (true);
create policy r on public.members for select to authenticated using (user_id=(select auth.uid()) or (select public.is_admin()));
create policy r on public.mailboxes for select to authenticated using ((select public.is_admin()) or branch_id=(select public.my_branch()));
create policy r on public.claims for select to authenticated using ((select public.is_admin()) or branch_id=(select public.my_branch()));
create policy r on public.emails for select to authenticated using ((select public.is_admin()) or branch_id=(select public.my_branch()));
create policy r on public.portal_status for select to authenticated using (exists(select 1 from public.claims c where c.claim_no=portal_status.claim_no));
revoke execute on function public.is_admin(), public.my_branch(), public.join_branch(text), public.review_member(uuid,boolean), public.invite_codes() from public, anon;
grant execute on function public.is_admin(), public.my_branch(), public.join_branch(text), public.review_member(uuid,boolean), public.invite_codes() to authenticated;
