-- Stripe: columnas en pagos, cobro domicilio con tarjeta y validaciones en flujo cocina.

alter table public.pagos
  add column if not exists stripe_checkout_session_id text,
  add column if not exists stripe_payment_intent_id text,
  add column if not exists stripe_invoice_id text;

create unique index if not exists pagos_stripe_payment_intent_id_key
  on public.pagos (stripe_payment_intent_id)
  where stripe_payment_intent_id is not null;

create unique index if not exists pedidos_domicilio_stripe_pi_key
  on public.pedidos_domicilio (stripe_payment_intent_id)
  where stripe_payment_intent_id is not null;

-- Completa el cobro con tarjeta (solo servidor / service role).
create or replace function public.domicilio_completar_pago_tarjeta(
  p_pedido_id uuid,
  p_payment_intent_id text,
  p_monto numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
  v_venta public.ventas%rowtype;
begin
  if p_payment_intent_id is null or trim(p_payment_intent_id) = '' then
    raise exception 'Falta el identificador del pago en Stripe.';
  end if;

  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto del pago debe ser mayor a cero.';
  end if;

  select * into v_ped
  from public.pedidos_domicilio
  where id = p_pedido_id
  for update;

  if not found then
    raise exception 'Pedido no encontrado.';
  end if;

  if v_ped.metodo_pago <> 'tarjeta' then
    raise exception 'Este pedido no es de pago con tarjeta.';
  end if;

  if v_ped.pago_estado = 'pagado' then
    if v_ped.stripe_payment_intent_id is not null
      and v_ped.stripe_payment_intent_id <> trim(p_payment_intent_id) then
      raise exception 'El pedido ya tiene otro pago registrado.';
    end if;
    return;
  end if;

  if v_ped.pago_estado not in ('pendiente', 'autorizado') then
    raise exception 'El pedido no puede recibir un pago (estado: %).', v_ped.pago_estado;
  end if;

  select * into v_venta
  from public.ventas
  where id = v_ped.venta_id
  for update;

  if v_venta.estado = 'cobrada' then
    update public.pedidos_domicilio
    set
      pago_estado = 'pagado',
      stripe_payment_intent_id = trim(p_payment_intent_id)
    where id = p_pedido_id;
    return;
  end if;

  if v_venta.estado <> 'abierta' then
    raise exception 'La venta del pedido no está abierta (estado: %).', v_venta.estado;
  end if;

  if v_ped.total is not null and p_monto < v_ped.total then
    raise exception
      'El monto pagado (%) es menor al total del pedido (%).',
      p_monto,
      v_ped.total;
  end if;

  insert into public.pagos (venta_id, metodo, monto, stripe_payment_intent_id)
  values (v_ped.venta_id, 'tarjeta', p_monto, trim(p_payment_intent_id));

  update public.ventas
  set estado = 'cobrada', total = coalesce(v_ped.total, p_monto)
  where id = v_ped.venta_id;

  update public.pedidos_domicilio
  set
    pago_estado = 'pagado',
    stripe_payment_intent_id = trim(p_payment_intent_id)
  where id = p_pedido_id;
end;
$$;

create or replace function public.domicilio_marcar_reembolso(p_pedido_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
begin
  select * into v_ped
  from public.pedidos_domicilio
  where id = p_pedido_id
  for update;

  if not found then
    raise exception 'Pedido no encontrado.';
  end if;

  if v_ped.metodo_pago <> 'tarjeta' then
    raise exception 'Solo aplica a pedidos con tarjeta.';
  end if;

  if v_ped.pago_estado = 'reembolsado' then
    return;
  end if;

  if v_ped.pago_estado <> 'pagado' then
    raise exception 'El pedido no tiene un pago con tarjeta que reembolsar.';
  end if;

  update public.pedidos_domicilio
  set pago_estado = 'reembolsado'
  where id = p_pedido_id;
end;
$$;

revoke all on function public.domicilio_completar_pago_tarjeta(uuid, text, numeric) from public;
revoke all on function public.domicilio_marcar_reembolso(uuid) from public;
grant execute on function public.domicilio_completar_pago_tarjeta(uuid, text, numeric) to service_role;
grant execute on function public.domicilio_marcar_reembolso(uuid) to service_role;

create or replace function public.aceptar_pedido(
  p_pedido_id uuid,
  p_tiempo_estimado_min int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
begin
  perform public.domicilio_assert_personal();

  if p_tiempo_estimado_min is null or p_tiempo_estimado_min <= 0 then
    raise exception 'Indica un tiempo estimado en minutos mayor a cero.';
  end if;

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if v_ped.estado <> 'pendiente' then
    raise exception 'Solo se puede aceptar un pedido en estado pendiente (actual: %).', v_ped.estado;
  end if;

  if v_ped.metodo_pago = 'tarjeta' and v_ped.pago_estado <> 'pagado' then
    raise exception 'Esperando pago con tarjeta. El cliente debe completar el cobro antes de aceptar.';
  end if;

  perform public.domicilio_validar_existencias_suficientes(v_ped.venta_id);
  perform public.domicilio_aplicar_movimientos_venta(v_ped.venta_id, 'salida_venta', -1);

  update public.pedidos_domicilio
  set
    estado = 'en_preparacion',
    aceptado_at = now(),
    tiempo_estimado_min = p_tiempo_estimado_min
  where id = p_pedido_id;
end;
$$;

create or replace function public.entregar_pedido(
  p_pedido_id uuid,
  p_monto_recibido numeric default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
begin
  perform public.domicilio_assert_personal();

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if v_ped.estado <> 'en_camino' then
    raise exception 'Solo se puede entregar un pedido en camino (actual: %).', v_ped.estado;
  end if;

  if v_ped.metodo_pago = 'efectivo' then
    if p_monto_recibido is null or p_monto_recibido < v_ped.total then
      raise exception
        'El monto recibido debe ser al menos el total del pedido (%).',
        v_ped.total;
    end if;

    insert into public.pagos (venta_id, metodo, monto)
    values (v_ped.venta_id, 'efectivo', v_ped.total);

    update public.ventas
    set estado = 'cobrada', total = v_ped.total
    where id = v_ped.venta_id;

    update public.pedidos_domicilio
    set
      estado = 'entregado',
      pago_estado = 'pagado',
      entregado_at = now()
    where id = p_pedido_id;
  else
    if v_ped.pago_estado <> 'pagado' then
      raise exception 'El pedido con tarjeta debe estar pagado antes de entregar.';
    end if;

    update public.pedidos_domicilio
    set estado = 'entregado', entregado_at = now()
    where id = p_pedido_id;
  end if;
end;
$$;