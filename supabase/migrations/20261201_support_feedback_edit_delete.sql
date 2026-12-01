grant update (category, title, comment) on table public.support_feedback to authenticated;
grant delete on table public.support_feedback to authenticated;

drop policy if exists "Users can edit their own feedback" on public.support_feedback;
create policy "Users can edit their own feedback"
  on public.support_feedback for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own feedback" on public.support_feedback;
create policy "Users can delete their own feedback"
  on public.support_feedback for delete to authenticated
  using (auth.uid() = user_id);
