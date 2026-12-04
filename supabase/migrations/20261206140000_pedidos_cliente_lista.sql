-- Lista y detalle de pedidos del cliente con folio D-#### (sin depender de RLS en ventas).

create or replace function public.pedidos_cliente_lista()
returns table (
  id uuid,
  venta_id uuid,
  venta_folio text,
  estado text,
  tipo_entrega text,
  pago_estado text,
  metodo_pago text,
  total numeric,
  created_at timestamptz,
  codigo_entrega text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    pd.id,
    pd.venta_id,
    v.folio as venta_folio,
    pd.estado,
    coalesce(pd.tipo_entrega, 'envio') as tipo_entrega,
    pd.pago_estado,
    pd.metodo_pago,
    pd.total,
    pd.created_at,
    pd.codigo_entrega
  from public.pedidos_domicilio pd
  join public.ventas v on v.id = pd.venta_id
  where pd.cliente_id = auth.uid()
  order by pd.created_at desc
  limit 30;
$$;

create or replace function public.pedidos_cliente_obtener(p_pedido_id uuid)
returns table (
  id uuid,
  venta_id uuid,
  venta_folio text,
  estado text,
  tipo_entrega text,
  pago_estado text,
  metodo_pago text,
  total numeric,
  motivo_rechazo text,
  codigo_entrega text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    pd.id,
    pd.venta_id,
    v.folio as venta_folio,
    pd.estado,
    coalesce(pd.tipo_entrega, 'envio') as tipo_entrega,
    pd.pago_estado,
    pd.metodo_pago,
    pd.total,
    pd.motivo_rechazo,
    pd.codigo_entrega
  from public.pedidos_domicilio pd
  join public.ventas v on v.id = pd.venta_id
  where pd.id = p_pedido_id
    and pd.cliente_id = auth.uid();
$$;

grant execute on function public.pedidos_cliente_lista() to authenticated;
grant execute on function public.pedidos_cliente_obtener(uuid) to authenticated;
revoke execute on function public.pedidos_cliente_lista() from anon, public;
revoke execute on function public.pedidos_cliente_obtener(uuid) from anon, public;