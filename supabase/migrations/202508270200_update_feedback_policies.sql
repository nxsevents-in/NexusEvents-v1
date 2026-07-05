-- Update feedback policies to allow events created under either creator_id or user_id

-- feedback_forms policy
drop policy if exists "organizer manage forms" on public.feedback_forms;
create policy "organizer manage forms" on public.feedback_forms
  for all to authenticated
  using (
    exists (
      select 1
      from public.events e
      where e.id = event_id
        and e.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.events e
      where e.id = event_id
        and e.creator_id = auth.uid()
    )
  );

-- feedback_questions policy
drop policy if exists "organizer manage questions" on public.feedback_questions;
create policy "organizer manage questions" on public.feedback_questions
  for all to authenticated
  using (
    exists (
      select 1
      from public.feedback_forms f
      join public.events e on e.id = f.event_id
      where f.id = form_id
        and e.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.feedback_forms f
      join public.events e on e.id = f.event_id
      where f.id = form_id
        and e.creator_id = auth.uid()
    )
  );


