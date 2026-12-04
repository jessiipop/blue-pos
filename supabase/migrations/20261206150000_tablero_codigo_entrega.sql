-- Incluir codigo_entrega en listas del tablero de cocina.
-- Postgres no permite CREATE OR REPLACE si cambia el tipo de retorno (OUT).

drop function if exists public.pedidos_domicilio_lista_activos();
drop function if exists public.pedidos_domicilio_lista_terminados_hoy();

create or replace function public.pedidos_domicilio_lista_activos()
returns table (
  id uuid,
  venta_id uuid,
  cliente_id uuid,
  estado text,
  tipo_entrega text,
  nombre_contacto text,
  telefono text,
  calle text,
  numero text,
  colonia text,
  cp text,
  referencias text,
  notas text,
  metodo_pago text,
  pago_estado text,
  paga_con numeric,
  subtotal numeric,
  costo_envio numeric,
  total numeric,
  tiempo_estimado_min integer,
  repartidor text,
  motivo_rechazo text,
  created_at timestamptz,
  aceptado_at timestamptz,
  listo_at timestamptz,
  en_camino_at timestamptz,
  entregado_at timestamptz,
  cancelado_at timestamptz,
  stripe_payment_intent_id text,
  codigo_entrega text,
  venta_folio text,
  venta_estado text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    pd.id,
    pd.venta_id,
    pd.cliente_id,
    pd.estado,
    coalesce(pd.tipo_entrega, 'envio') as tipo_entrega,
    pd.nombre_contacto,
    pd.telefono,
    pd.calle,
    pd.numero,
    pd.colonia,
    pd.cp,
    pd.referencias,
    pd.notas,
    pd.metodo_pago,
    pd.pago_estado,
    pd.paga_con,
    pd.subtotal,
    pd.costo_envio,
    pd.total,
    pd.tiempo_estimado_min,
    pd.repartidor,
    pd.motivo_rechazo,
    pd.created_at,
    pd.aceptado_at,
    pd.listo_at,
    pd.en_camino_at,
    pd.entregado_at,
    pd.cancelado_at,
    pd.stripe_payment_intent_id,
    pd.codigo_entrega,
    v.folio as venta_folio,
    v.estado as venta_estado
  from public.pedidos_domicilio pd
  join public.ventas v on v.id = pd.venta_id
  where public.es_personal()
    and pd.estado in (
      'pendiente',
      'en_preparacion',
      'listo',
      'en_camino'
    )
  order by pd.created_at asc;
$$;

create or replace function public.pedidos_domicilio_lista_terminados_hoy()
returns table (
  id uuid,
  venta_id uuid,
  cliente_id uuid,
  estado text,
  tipo_entrega text,
  nombre_contacto text,
  telefono text,
  calle text,
  numero text,
  colonia text,
  cp text,
  referencias text,
  notas text,
  metodo_pago text,
  pago_estado text,
  paga_con numeric,
  subtotal numeric,
  costo_envio numeric,
  total numeric,
  tiempo_estimado_min integer,
  repartidor text,
  motivo_rechazo text,
  created_at timestamptz,
  aceptado_at timestamptz,
  listo_at timestamptz,
  en_camino_at timestamptz,
  entregado_at timestamptz,
  cancelado_at timestamptz,
  stripe_payment_intent_id text,
  codigo_entrega text,
  venta_folio text,
  venta_estado text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    pd.id,
    pd.venta_id,
    pd.cliente_id,
    pd.estado,
    coalesce(pd.tipo_entrega, 'envio') as tipo_entrega,
    pd.nombre_contacto,
    pd.telefono,
    pd.calle,
    pd.numero,
    pd.colonia,
    pd.cp,
    pd.referencias,
    pd.notas,
    pd.metodo_pago,
    pd.pago_estado,
    pd.paga_con,
    pd.subtotal,
    pd.costo_envio,
    pd.total,
    pd.tiempo_estimado_min,
    pd.repartidor,
    pd.motivo_rechazo,
    pd.created_at,
    pd.aceptado_at,
    pd.listo_at,
    pd.en_camino_at,
    pd.entregado_at,
    pd.cancelado_at,
    pd.stripe_payment_intent_id,
    pd.codigo_entrega,
    v.folio as venta_folio,
    v.estado as venta_estado
  from public.pedidos_domicilio pd
  join public.ventas v on v.id = pd.venta_id
  where public.es_personal()
    and pd.estado in ('entregado', 'rechazado', 'cancelado')
    and pd.created_at >= date_trunc('day', now() at time zone 'utc')
  order by pd.created_at desc;
$$;

grant execute on function public.pedidos_domicilio_lista_activos() to authenticated;
grant execute on function public.pedidos_domicilio_lista_terminados_hoy() to authenticated;
revoke execute on function public.pedidos_domicilio_lista_activos() from anon;
revoke execute on function public.pedidos_domicilio_lista_terminados_hoy() from anon;