-- Todos los pedidos pasan por «Por entregar» (en_camino): reparto o listos en barra.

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
  else
    v_repartidor := coalesce(v_repartidor, 'Mostrador');
  end if;

  update public.pedidos_domicilio
  set
    estado = 'en_camino',
    repartidor = v_repartidor,
    en_camino_at = now()
  where id = p_pedido_id;
end;
$$;

create or replace function public.entregar_pedido(
  p_pedido_id uuid,
  p_monto_recibido numeric default null,
  p_metodo_cobro text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped public.pedidos_domicilio;
  v_metodo text;
begin
  perform public.domicilio_assert_personal();

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if v_ped.estado <> 'en_camino' then
    raise exception
      'Solo se puede entregar un pedido por entregar (actual: %).',
      v_ped.estado;
  end if;

  if v_ped.metodo_pago = 'en_tienda' then
    v_metodo := nullif(trim(p_metodo_cobro), '');
    if v_metodo not in ('efectivo', 'tarjeta') then
      raise exception 'Indica si el cliente pagó en tienda con efectivo o tarjeta.';
    end if;
    if v_metodo = 'efectivo' then
      if p_monto_recibido is null or p_monto_recibido < v_ped.total then
        raise exception
          'El monto recibido debe ser al menos el total del pedido (%).',
          v_ped.total;
      end if;
    end if;

    insert into public.pagos (venta_id, metodo, monto)
    values (v_ped.venta_id, v_metodo, v_ped.total);

    update public.ventas
    set estado = 'cobrada', total = v_ped.total
    where id = v_ped.venta_id;

    update public.pedidos_domicilio
    set
      estado = 'entregado',
      pago_estado = 'pagado',
      entregado_at = now()
    where id = p_pedido_id;
    return;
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
    return;
  end if;

  if v_ped.metodo_pago = 'tarjeta' then
    if v_ped.pago_estado <> 'pagado' then
      raise exception 'El pedido con tarjeta debe estar pagado en línea antes de entregar.';
    end if;

    update public.pedidos_domicilio
    set estado = 'entregado', entregado_at = now()
    where id = p_pedido_id;
    return;
  end if;

  raise exception 'Método de pago no válido para entregar.';
end;
$$;