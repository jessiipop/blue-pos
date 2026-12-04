-- Módulo repartidor: rol, código de entrega y RPCs del host delivery.

-- 1. Rol repartidor
alter table public.perfiles drop constraint if exists perfiles_rol;

alter table public.perfiles
  add constraint perfiles_rol
  check (rol in ('cliente', 'mesero', 'administrador', 'repartidor'));

create or replace function public.es_repartidor()
returns boolean
language sql
stable
set search_path = public
as $$
  select public.rol_actual() = 'repartidor';
$$;

-- 2. Código que el cliente muestra al repartidor
alter table public.pedidos_domicilio
  add column if not exists codigo_entrega text;

create index if not exists pedidos_domicilio_codigo_entrega_idx
  on public.pedidos_domicilio (codigo_entrega)
  where codigo_entrega is not null and estado = 'en_camino';

create or replace function public.domicilio_nuevo_codigo_entrega()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  v_int bigint;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_i int;
begin
  loop
    v_code := '';
    for v_i in 1..6 loop
      v_int := floor(random() * length(v_chars))::int + 1;
      v_code := v_code || substr(v_chars, v_int::int, 1);
    end loop;

    exit when not exists (
      select 1
      from public.pedidos_domicilio pd
      where pd.codigo_entrega = v_code
        and pd.estado = 'en_camino'
    );
  end loop;

  return v_code;
end;
$$;

revoke all on function public.domicilio_nuevo_codigo_entrega() from public;
grant execute on function public.domicilio_nuevo_codigo_entrega() to authenticated;

-- 3. Al enviar un envío, generar código para el cliente
create or replace function public.enviar_pedido(
  p_pedido_id uuid,
  p_repartidor text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
  v_repartidor text;
  v_codigo text;
begin
  perform public.domicilio_assert_personal();

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if v_ped.estado <> 'listo' then
    raise exception 'Solo se puede enviar un pedido listo (actual: %).', v_ped.estado;
  end if;

  v_repartidor := nullif(trim(p_repartidor), '');

  if v_ped.tipo_entrega = 'envio' then
    if v_repartidor is null then
      raise exception 'Indica el nombre del repartidor.';
    end if;
    if v_ped.metodo_pago = 'tarjeta' and v_ped.pago_estado <> 'pagado' then
      raise exception 'El envío con tarjeta debe estar pagado antes de salir a reparto.';
    end if;
    v_codigo := public.domicilio_nuevo_codigo_entrega();
  else
    v_repartidor := coalesce(v_repartidor, 'Mostrador');
    v_codigo := null;
  end if;

  update public.pedidos_domicilio
  set
    estado = 'en_camino',
    repartidor = v_repartidor,
    en_camino_at = now(),
    codigo_entrega = v_codigo
  where id = p_pedido_id;
end;
$$;

create or replace function public.delivery_assert_repartidor()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_repartidor() then
    raise exception 'Solo repartidores pueden acceder al módulo de delivery.';
  end if;
end;
$$;

create or replace function public.pedidos_delivery_lista_activos()
returns table (
  id uuid,
  venta_folio text,
  estado text,
  nombre_contacto text,
  telefono text,
  calle text,
  numero text,
  colonia text,
  cp text,
  referencias text,
  metodo_pago text,
  pago_estado text,
  total numeric,
  repartidor text,
  en_camino_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.delivery_assert_repartidor();

  return query
  select
    pd.id,
    v.folio,
    pd.estado,
    pd.nombre_contacto,
    pd.telefono,
    pd.calle,
    pd.numero,
    pd.colonia,
    pd.cp,
    pd.referencias,
    pd.metodo_pago,
    pd.pago_estado,
    pd.total,
    pd.repartidor,
    pd.en_camino_at
  from public.pedidos_domicilio pd
  join public.ventas v on v.id = pd.venta_id
  where coalesce(pd.tipo_entrega, 'envio') = 'envio'
    and pd.estado = 'en_camino'
    and pd.metodo_pago = 'tarjeta'
    and pd.pago_estado = 'pagado'
  order by pd.en_camino_at nulls last, pd.created_at;
end;
$$;

create or replace function public.pedidos_delivery_obtener(p_pedido_id uuid)
returns table (
  id uuid,
  venta_folio text,
  estado text,
  nombre_contacto text,
  telefono text,
  calle text,
  numero text,
  colonia text,
  cp text,
  referencias text,
  metodo_pago text,
  pago_estado text,
  total numeric,
  repartidor text,
  en_camino_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.delivery_assert_repartidor();

  return query
  select
    pd.id,
    v.folio,
    pd.estado,
    pd.nombre_contacto,
    pd.telefono,
    pd.calle,
    pd.numero,
    pd.colonia,
    pd.cp,
    pd.referencias,
    pd.metodo_pago,
    pd.pago_estado,
    pd.total,
    pd.repartidor,
    pd.en_camino_at
  from public.pedidos_domicilio pd
  join public.ventas v on v.id = pd.venta_id
  where pd.id = p_pedido_id
    and coalesce(pd.tipo_entrega, 'envio') = 'envio'
    and pd.estado = 'en_camino'
    and pd.metodo_pago = 'tarjeta'
    and pd.pago_estado = 'pagado';
end;
$$;

create or replace function public.delivery_confirmar_entrega(
  p_pedido_id uuid,
  p_codigo text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
  v_codigo text;
begin
  if not (public.es_repartidor() or public.es_personal()) then
    raise exception 'No tienes permiso para confirmar entregas.';
  end if;

  v_codigo := upper(nullif(trim(p_codigo), ''));
  if v_codigo is null or length(v_codigo) <> 6 then
    raise exception 'Indica el código de entrega de 6 caracteres.';
  end if;

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if coalesce(v_ped.tipo_entrega, 'envio') <> 'envio' then
    raise exception 'Este pedido no es un envío a domicilio.';
  end if;

  if v_ped.estado <> 'en_camino' then
    raise exception
      'Solo se puede confirmar un pedido por entregar (actual: %).',
      v_ped.estado;
  end if;

  if v_ped.metodo_pago <> 'tarjeta' or v_ped.pago_estado <> 'pagado' then
    raise exception 'El módulo delivery solo confirma envíos ya pagados con tarjeta.';
  end if;

  if v_ped.codigo_entrega is null or upper(v_ped.codigo_entrega) <> v_codigo then
    raise exception 'Código de entrega incorrecto.';
  end if;

  update public.pedidos_domicilio
  set estado = 'entregado', entregado_at = now()
  where id = p_pedido_id;
end;
$$;

grant execute on function public.pedidos_delivery_lista_activos() to authenticated;
grant execute on function public.pedidos_delivery_obtener(uuid) to authenticated;
grant execute on function public.delivery_confirmar_entrega(uuid, text) to authenticated;

revoke execute on function public.pedidos_delivery_lista_activos() from anon, public;
revoke execute on function public.pedidos_delivery_obtener(uuid) from anon, public;
revoke execute on function public.delivery_confirmar_entrega(uuid, text) from anon, public;