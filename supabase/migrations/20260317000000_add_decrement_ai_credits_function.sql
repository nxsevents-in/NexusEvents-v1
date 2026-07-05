create or replace function public.decrement_ai_credits(
  p_user_id uuid,
  p_amount integer,
  p_min integer
)
returns table (ai_credits integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid;
  v_caller_role text;
begin
  v_caller_id := auth.uid();
  v_caller_role := auth.role();

  if v_caller_role is distinct from 'service_role' then
    if v_caller_id is null or v_caller_id <> p_user_id then
      raise exception
        using message = 'Not authorized to decrement credits for this user',
              errcode = '42501';
    end if;
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception
      using message = 'Amount to decrement must be a positive integer',
            errcode = '22023';
  end if;

  if p_min is null or p_min < 0 then
    raise exception
      using message = 'Minimum balance must be a non-negative integer',
            errcode = '22023';
  end if;

  return query
  update profiles
  set ai_credits = ai_credits - p_amount
  where user_id = p_user_id
    and ai_credits is not null
    and ai_credits >= p_amount
    and ai_credits >= p_min
  returning ai_credits;
end;
$$;

revoke all on function public.decrement_ai_credits(uuid, integer, integer) from public;
grant execute on function public.decrement_ai_credits(uuid, integer, integer) to authenticated, service_role;
