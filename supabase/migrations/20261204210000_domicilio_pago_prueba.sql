-- Marcar tarjeta como pagada solo en pedidos de prueba del tablero (sin Stripe).

create or replace function public.pedido_domicilio_es_prueba_tablero(
  p_notas text,
  p_referencias text,
  p_nombre_contacto text
)
returns boolean
language sql
immutable
as $$
  select
    coalesce(trim(p_notas), '') = 'Prueba automática del tablero'
    and coalesce(trim(p_referencias), '') = 'Pedido generado en desarrollo'
    and coalesce(trim(p_nombre_contacto), '') like 'Prueba %';
$$;

create or replace function public.domicilio_simular_pago_prueba(p_pedido_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
  v_venta public.ventas%rowtype;
  v_pi text;
  v_monto numeric(12, 2);
begin
  perform public.domicilio_assert_personal();

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if not public.pedido_domicilio_es_prueba_tablero(
    v_ped.notas,
    v_ped.referencias,
    v_ped.nombre_contacto
  ) then
    raise exception 'Solo se puede simular pago en pedidos de prueba del tablero.';
  end if;

  if v_ped.metodo_pago <> 'tarjeta' then
    raise exception 'Este pedido de prueba no usa tarjeta.';
  end if;

  if v_ped.pago_estado = 'pagado' then
    return;
  end if;

  if v_ped.pago_estado not in ('pendiente', 'autorizado') then
    raise exception 'El pedido no puede recibir el pago de prueba (estado: %).', v_ped.pago_estado;
  end if;

  v_monto := coalesce(v_ped.total, v_ped.subtotal, 0);
  if v_monto <= 0 then
    raise exception 'El pedido de prueba no tiene total.';
  end if;

  v_pi := 'pi_prueba_' || replace(p_pedido_id::text, '-', '');

  select * into v_venta
  from public.ventas
  where id = v_ped.venta_id
  for update;

  if v_venta.estado = 'cobrada' then
    update public.pedidos_domicilio
    set
      pago_estado = 'pagado',
      stripe_payment_intent_id = v_pi
    where id = p_pedido_id;
    return;
  end if;

  if v_venta.estado <> 'abierta' then
    raise exception 'La venta del pedido no está abierta (estado: %).', v_venta.estado;
  end if;

  insert into public.pagos (venta_id, metodo, monto, stripe_payment_intent_id)
  values (v_ped.venta_id, 'tarjeta', v_monto, v_pi);

  update public.ventas
  set estado = 'cobrada', total = v_monto
  where id = v_ped.venta_id;

  update public.pedidos_domicilio
  set
    pago_estado = 'pagado',
    stripe_payment_intent_id = v_pi
  where id = p_pedido_id;
end;
$$;

grant execute on function public.domicilio_simular_pago_prueba(uuid) to authenticated;
revoke execute on function public.domicilio_simular_pago_prueba(uuid) from anon, public;