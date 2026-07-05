-- Feedback data model
-- Add feedback columns on events
alter table public.events
  add column if not exists feedback_enabled boolean not null default false,
  add column if not exists feedback_form_id uuid;

-- Forms
create table if not exists public.feedback_forms (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id)
);

-- Questions
create table if not exists public.feedback_questions (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.feedback_forms(id) on delete cascade,
  question_text text not null,
  question_type text not null check (question_type in ('text','mcq','checkbox')),
  options text[],
  required boolean not null default false,
  display_order int not null default 0
);

-- Responses (one per user per event)
create table if not exists public.feedback_responses (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.feedback_forms(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(form_id, user_id)
);

-- Answers
create table if not exists public.feedback_answers (
  id uuid primary key default gen_random_uuid(),
  response_id uuid not null references public.feedback_responses(id) on delete cascade,
  question_id uuid not null references public.feedback_questions(id) on delete cascade,
  answer_text text,
  answer_options text[]
);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_feedback_forms_updated_at on public.feedback_forms;
create trigger trg_feedback_forms_updated_at
before update on public.feedback_forms
for each row execute function public.set_updated_at();

-- RLS
alter table public.feedback_forms enable row level security;
alter table public.feedback_questions enable row level security;
alter table public.feedback_responses enable row level security;
alter table public.feedback_answers enable row level security;

-- Policies
-- Organizers (event creator) can manage forms/questions and view responses
drop policy if exists "organizer manage forms" on public.feedback_forms;
create policy "organizer manage forms" on public.feedback_forms
  for all to authenticated
  using (exists (select 1 from public.events e where e.id = event_id and e.creator_id = auth.uid()))
  with check (exists (select 1 from public.events e where e.id = event_id and e.creator_id = auth.uid()));

drop policy if exists "organizer manage questions" on public.feedback_questions;
create policy "organizer manage questions" on public.feedback_questions
  for all to authenticated
  using (exists (select 1 from public.feedback_forms f join public.events e on e.id=f.event_id where f.id=form_id and e.creator_id=auth.uid()))
  with check (exists (select 1 from public.feedback_forms f join public.events e on e.id=f.event_id where f.id=form_id and e.creator_id=auth.uid()));

drop policy if exists "users insert responses" on public.feedback_responses;
create policy "users insert responses" on public.feedback_responses
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users read their responses" on public.feedback_responses;
create policy "users read their responses" on public.feedback_responses
  for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.events e where e.id=event_id and e.creator_id=auth.uid()));

drop policy if exists "answers by response owner" on public.feedback_answers;
create policy "answers by response owner" on public.feedback_answers
  for all to authenticated
  using (exists (select 1 from public.feedback_responses r where r.id = response_id and r.user_id = auth.uid()))
  with check (exists (select 1 from public.feedback_responses r where r.id = response_id and r.user_id = auth.uid()));


























