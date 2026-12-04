-- El cliente lee el rol vía RPC (security definer), sin depender solo del SELECT en perfiles.

grant execute on function public.rol_actual() to authenticated;
revoke execute on function public.rol_actual() from anon, public;