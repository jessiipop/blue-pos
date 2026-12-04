-- PostgREST resuelve por firma completa: la UI solo envía p_metodo_cobro en pago en_tienda.
-- Unifica en la función de 3 argumentos y otorga execute explícito.

drop function if exists public.entregar_pedido(uuid, numeric);

grant execute on function public.entregar_pedido(uuid, numeric, text) to authenticated;
revoke execute on function public.entregar_pedido(uuid, numeric, text) from anon, public;