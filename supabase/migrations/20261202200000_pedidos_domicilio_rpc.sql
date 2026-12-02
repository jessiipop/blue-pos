-- RPC pedidos a domicilio (SECURITY DEFINER).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.domicilio_assert_personal()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.es_personal() then
    raise exception 'Solo el personal del restaurante puede realizar esta acción.';
  end if;
end;
$$;

create or replace function public.domicilio_bloquear_pedido(p_pedido_id uuid)
returns public.pedidos_domicilio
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
    raise exception 'No se encontró el pedido.';
  end if;

  return v_ped;
end;
$$;

create or replace function public.domicilio_descuento_combo(p_num_productos int)
returns int
language sql
immutable
as $$
  select case
    when p_num_productos >= 5 then 30
    when p_num_productos >= 3 then 20
    when p_num_productos = 2 then 10
    else 0
  end;
$$;

create or replace function public.domicilio_precio_catalogo(p_producto_id uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tipo text;
  v_precio numeric(12, 2);
  v_subtotal numeric := 0;
  v_num int;
  v_desc int;
  r record;
begin
  select p.tipo, p.precio
  into v_tipo, v_precio
  from public.productos p
  where p.id = p_producto_id;

  if v_tipo is null then
    return null;
  end if;

  if v_tipo <> 'combo' then
    return v_precio;
  end if;

  select count(*)::int into v_num
  from public.combo_componentes cc
  where cc.combo_id = p_producto_id;

  if v_num = 0 then
    return null;
  end if;

  v_desc := public.domicilio_descuento_combo(v_num);

  for r in
    select cc.producto_id, cc.cantidad
    from public.combo_componentes cc
    where cc.combo_id = p_producto_id
  loop
    select p.precio into v_precio
    from public.productos p
    where p.id = r.producto_id;

    if v_precio is null then
      return null;
    end if;

    v_subtotal := v_subtotal + v_precio * r.cantidad;
  end loop;

  return round(v_subtotal * (1 - v_desc::numeric / 100), 2);
end;
$$;

create or replace function public.domicilio_nota_combo(p_producto_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_num int;
  v_desc int;
begin
  select count(*)::int into v_num
  from public.combo_componentes
  where combo_id = p_producto_id;

  v_desc := public.domicilio_descuento_combo(v_num);
  return format('combo · %s producto(s) · −%s%%', v_num, v_desc);
end;
$$;

create or replace function public.domicilio_ajustar_existencia(
  p_producto_id uuid,
  p_delta numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actual numeric;
  v_nueva numeric;
begin
  select e.cantidad into v_actual
  from public.existencias e
  where e.producto_id = p_producto_id
  for update;

  v_actual := coalesce(v_actual, 0);
  v_nueva := v_actual + p_delta;

  if v_nueva < 0 then
    raise exception 'Existencia insuficiente para el producto %.', p_producto_id;
  end if;

  if v_actual = 0 and p_delta > 0 then
    insert into public.existencias (producto_id, cantidad)
    values (p_producto_id, v_nueva);
  elsif v_actual <> 0 then
    update public.existencias
    set cantidad = v_nueva
    where producto_id = p_producto_id;
  else
    insert into public.existencias (producto_id, cantidad)
    values (p_producto_id, v_nueva)
    on conflict (producto_id) do update set cantidad = excluded.cantidad;
  end if;
end;
$$;

create or replace function public.domicilio_requerimientos_venta(p_venta_id uuid)
returns table (producto_id uuid, cantidad numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_linea record;
  v_tipo text;
  r record;
begin
  create temp table if not exists domicilio_req (
    producto_id uuid primary key,
    cantidad numeric not null default 0
  ) on commit drop;

  truncate domicilio_req;

  for v_linea in
    select vl.producto_id, vl.cantidad
    from public.venta_lineas vl
    where vl.venta_id = p_venta_id
      and vl.producto_id is not null
  loop
    select p.tipo into v_tipo from public.productos p where p.id = v_linea.producto_id;

    if v_tipo = 'combo' then
      for r in
        select cc.producto_id, v_linea.cantidad * cc.cantidad as qty
        from public.combo_componentes cc
        where cc.combo_id = v_linea.producto_id
      loop
        insert into domicilio_req as d (producto_id, cantidad)
        values (r.producto_id, r.qty)
        on conflict (producto_id) do update
        set cantidad = d.cantidad + excluded.cantidad;
      end loop;
    else
      insert into domicilio_req as d (producto_id, cantidad)
      values (v_linea.producto_id, v_linea.cantidad)
      on conflict (producto_id) do update
      set cantidad = d.cantidad + excluded.cantidad;
    end if;
  end loop;

  return query select d.producto_id, d.cantidad from domicilio_req d;
end;
$$;

create or replace function public.domicilio_validar_existencias_suficientes(p_venta_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_stock numeric;
  v_nombre text;
begin
  for r in select * from public.domicilio_requerimientos_venta(p_venta_id)
  loop
    select coalesce(e.cantidad, 0), p.nombre
    into v_stock, v_nombre
    from public.productos p
    left join public.existencias e on e.producto_id = p.id
    where p.id = r.producto_id;

    if v_stock < r.cantidad then
      raise exception
        'Stock insuficiente para %. Necesario: %, disponible: %.',
        coalesce(v_nombre, r.producto_id::text),
        r.cantidad,
        v_stock;
    end if;
  end loop;
end;
$$;

create or replace function public.domicilio_aplicar_movimientos_venta(
  p_venta_id uuid,
  p_tipo text,
  p_sign numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta public.ventas%rowtype;
  v_linea record;
  v_tipo_prod text;
  r record;
  v_nota text;
begin
  select * into v_venta from public.ventas where id = p_venta_id;

  for v_linea in
    select vl.producto_id, vl.cantidad
    from public.venta_lineas vl
    where vl.venta_id = p_venta_id
      and vl.producto_id is not null
  loop
    select p.tipo, p.nombre into v_tipo_prod, v_nota
    from public.productos p
    where p.id = v_linea.producto_id;

    if v_tipo_prod = 'combo' then
      v_nota := format('Venta combo %s', v_nota);
      for r in
        select cc.producto_id, v_linea.cantidad * cc.cantidad as qty
        from public.combo_componentes cc
        where cc.combo_id = v_linea.producto_id
      loop
        insert into public.movimientos_inventario (
          producto_id, caja_id, venta_id, tipo, cantidad, nota
        )
        values (
          r.producto_id,
          v_venta.caja_id,
          p_venta_id,
          p_tipo,
          r.qty,
          v_nota
        );
        perform public.domicilio_ajustar_existencia(r.producto_id, p_sign * r.qty);
      end loop;
    else
      v_nota := format('Venta %s', coalesce(v_venta.folio, p_venta_id::text));
      insert into public.movimientos_inventario (
        producto_id, caja_id, venta_id, tipo, cantidad, nota
      )
      values (
        v_linea.producto_id,
        v_venta.caja_id,
        p_venta_id,
        p_tipo,
        v_linea.cantidad,
        v_nota
      );
      perform public.domicilio_ajustar_existencia(
        v_linea.producto_id,
        p_sign * v_linea.cantidad
      );
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cliente: crear pedido
-- ---------------------------------------------------------------------------

create or replace function public.crear_pedido_domicilio(
  items jsonb,
  contacto jsonb,
  metodo_pago text,
  paga_con numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_cfg public.config_domicilio%rowtype;
  v_item jsonb;
  v_producto_id uuid;
  v_cantidad numeric;
  v_producto public.productos%rowtype;
  v_precio numeric(12, 2);
  v_subtotal numeric(12, 2) := 0;
  v_costo_envio numeric(12, 2);
  v_total numeric(12, 2);
  v_cp text;
  v_venta_id uuid;
  v_pedido_id uuid;
  v_folio text;
  v_nota text;
  req record;
  v_stock numeric;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Debes iniciar sesión para pedir a domicilio.';
  end if;

  select * into v_cfg from public.config_domicilio where id = 1 for update;

  if not v_cfg.recibiendo_pedidos then
    raise exception 'En este momento no recibimos pedidos a domicilio.';
  end if;

  v_cp := nullif(trim(contacto->>'cp'), '');
  if coalesce(array_length(v_cfg.codigos_postales, 1), 0) > 0 then
    if v_cp is null or not (v_cp = any (v_cfg.codigos_postales)) then
      raise exception 'El código postal no está en la zona de entrega.';
    end if;
  end if;

  if metodo_pago not in ('tarjeta', 'efectivo') then
    raise exception 'Método de pago no válido. Usa tarjeta o efectivo.';
  end if;

  if items is null
    or jsonb_typeof(items) <> 'array'
    or jsonb_array_length(items) = 0 then
    raise exception 'Agrega al menos un producto al pedido.';
  end if;

  create temp table if not exists domicilio_req (
    producto_id uuid primary key,
    cantidad numeric not null default 0
  ) on commit drop;

  truncate domicilio_req;

  create temp table if not exists domicilio_lineas (
    producto_id uuid not null,
    cantidad numeric not null,
    precio_unitario numeric(12, 2) not null,
    notas text
  ) on commit drop;

  truncate domicilio_lineas;

  for v_item in select * from jsonb_array_elements(items)
  loop
    v_producto_id := (v_item->>'producto_id')::uuid;
    v_cantidad := (v_item->>'cantidad')::numeric;

    if v_producto_id is null or v_cantidad is null or v_cantidad <= 0 then
      raise exception 'Cada artículo debe incluir producto_id y cantidad mayor a cero.';
    end if;

    select * into v_producto
    from public.productos p
    where p.id = v_producto_id
    for update;

    if not found then
      raise exception 'Producto no encontrado.';
    end if;

    if not v_producto.activo then
      raise exception 'El producto % no está disponible.', v_producto.nombre;
    end if;

    if v_producto.tipo not in ('directo', 'preparado', 'combo') then
      raise exception 'El producto % no se puede pedir a domicilio.', v_producto.nombre;
    end if;

    v_precio := public.domicilio_precio_catalogo(v_producto_id);
    if v_precio is null or v_precio < 0 then
      raise exception 'El producto % no tiene precio en catálogo.', v_producto.nombre;
    end if;

    v_nota := null;
    if v_producto.tipo = 'combo' then
      v_nota := public.domicilio_nota_combo(v_producto_id);
    end if;

    insert into domicilio_lineas (producto_id, cantidad, precio_unitario, notas)
    values (v_producto_id, v_cantidad, v_precio, v_nota);

    v_subtotal := v_subtotal + v_precio * v_cantidad;

    if v_producto.tipo = 'combo' then
      for req in
        select cc.producto_id, v_cantidad * cc.cantidad as qty
        from public.combo_componentes cc
        where cc.combo_id = v_producto_id
      loop
        if not exists (select 1 from public.combo_componentes where combo_id = v_producto_id) then
          raise exception 'El combo % no tiene componentes.', v_producto.nombre;
        end if;
        insert into domicilio_req as d (producto_id, cantidad)
        values (req.producto_id, req.qty)
        on conflict (producto_id) do update
        set cantidad = d.cantidad + excluded.cantidad;
      end loop;
    else
      insert into domicilio_req as d (producto_id, cantidad)
      values (v_producto_id, v_cantidad)
      on conflict (producto_id) do update
      set cantidad = d.cantidad + excluded.cantidad;
    end if;
  end loop;

  for req in select * from domicilio_req
  loop
    select coalesce(e.cantidad, 0) into v_stock
    from public.productos p
    left join public.existencias e on e.producto_id = p.id
    where p.id = req.producto_id;

    if v_stock < req.cantidad then
      raise exception
        'Stock insuficiente para completar el pedido (producto %).',
        req.producto_id::text;
    end if;
  end loop;

  v_costo_envio := coalesce(v_cfg.costo_envio, 0);
  v_total := v_subtotal + v_costo_envio;

  if v_cfg.pedido_minimo is not null and v_subtotal < v_cfg.pedido_minimo then
    raise exception
      'El subtotal (%) es menor al pedido mínimo (%).',
      v_subtotal,
      v_cfg.pedido_minimo;
  end if;

  if metodo_pago = 'efectivo' then
    if paga_con is null or paga_con < v_total then
      raise exception
        'Para pago en efectivo indica cuánto pagarás (paga_con) y debe ser al menos el total (%).',
        v_total;
    end if;
  end if;

  v_folio := 'D-' || to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS');

  insert into public.ventas (folio, estado, canal, total)
  values (v_folio, 'abierta', 'domicilio', v_total)
  returning id into v_venta_id;

  insert into public.venta_lineas (venta_id, producto_id, cantidad, precio_unitario, notas)
  select v_venta_id, dl.producto_id, dl.cantidad, dl.precio_unitario, dl.notas
  from domicilio_lineas dl;

  insert into public.pedidos_domicilio (
    venta_id,
    cliente_id,
    estado,
    nombre_contacto,
    telefono,
    calle,
    numero,
    colonia,
    cp,
    referencias,
    notas,
    metodo_pago,
    pago_estado,
    paga_con,
    subtotal,
    costo_envio,
    total
  )
  values (
    v_venta_id,
    v_uid,
    'pendiente',
    contacto->>'nombre_contacto',
    contacto->>'telefono',
    contacto->>'calle',
    contacto->>'numero',
    contacto->>'colonia',
    v_cp,
    contacto->>'referencias',
    contacto->>'notas',
    metodo_pago,
    'pendiente',
  case when metodo_pago = 'efectivo' then paga_con else null end,
    v_subtotal,
    v_costo_envio,
    v_total
  )
  returning id into v_pedido_id;

  return v_pedido_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Personal
-- ---------------------------------------------------------------------------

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

create or replace function public.rechazar_pedido(
  p_pedido_id uuid,
  p_motivo text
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

  if v_ped.estado <> 'pendiente' then
    raise exception 'Solo se puede rechazar un pedido pendiente (actual: %).', v_ped.estado;
  end if;

  insert into public.cancelaciones (venta_id, motivo)
  values (v_ped.venta_id, p_motivo);

  update public.ventas
  set estado = 'cancelada'
  where id = v_ped.venta_id;

  update public.pedidos_domicilio
  set
    estado = 'rechazado',
    motivo_rechazo = p_motivo,
    cancelado_at = now()
  where id = p_pedido_id;
end;
$$;

create or replace function public.marcar_listo(p_pedido_id uuid)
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

  if v_ped.estado <> 'en_preparacion' then
    raise exception
      'Solo se puede marcar listo desde en_preparacion (actual: %).',
      v_ped.estado;
  end if;

  update public.pedidos_domicilio
  set estado = 'listo', listo_at = now()
  where id = p_pedido_id;
end;
$$;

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
begin
  perform public.domicilio_assert_personal();

  if p_repartidor is null or trim(p_repartidor) = '' then
    raise exception 'Indica el nombre del repartidor.';
  end if;

  v_ped := public.domicilio_bloquear_pedido(p_pedido_id);

  if v_ped.estado <> 'listo' then
    raise exception 'Solo se puede enviar un pedido listo (actual: %).', v_ped.estado;
  end if;

  update public.pedidos_domicilio
  set
    estado = 'en_camino',
    repartidor = trim(p_repartidor),
    en_camino_at = now()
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
    update public.pedidos_domicilio
    set estado = 'entregado', entregado_at = now()
    where id = p_pedido_id;
  end if;
end;
$$;

create or replace function public.cancelar_pedido(
  p_pedido_id uuid,
  p_motivo text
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

  if v_ped.estado not in ('en_preparacion', 'listo') then
    raise exception
      'Solo se puede cancelar en preparación o listo (actual: %).',
      v_ped.estado;
  end if;

  perform public.domicilio_aplicar_movimientos_venta(v_ped.venta_id, 'cancelacion', 1);

  insert into public.cancelaciones (venta_id, motivo)
  values (v_ped.venta_id, p_motivo);

  update public.ventas
  set estado = 'cancelada'
  where id = v_ped.venta_id;

  update public.pedidos_domicilio
  set
    estado = 'cancelado',
    cancelado_at = now()
  where id = p_pedido_id;
end;
$$;

-- Permisos RPC: solo authenticated (helpers sin grant; solo las llaman estas funciones).
revoke all on function public.crear_pedido_domicilio(jsonb, jsonb, text, numeric) from public;
revoke execute on function public.crear_pedido_domicilio(jsonb, jsonb, text, numeric) from anon;
grant execute on function public.crear_pedido_domicilio(jsonb, jsonb, text, numeric) to authenticated;

grant execute on function public.aceptar_pedido(uuid, int) to authenticated;
grant execute on function public.rechazar_pedido(uuid, text) to authenticated;
grant execute on function public.marcar_listo(uuid) to authenticated;
grant execute on function public.enviar_pedido(uuid, text) to authenticated;
grant execute on function public.entregar_pedido(uuid, numeric) to authenticated;
grant execute on function public.cancelar_pedido(uuid, text) to authenticated;

revoke execute on function public.aceptar_pedido(uuid, int) from anon, public;
revoke execute on function public.rechazar_pedido(uuid, text) from anon, public;
revoke execute on function public.marcar_listo(uuid) from anon, public;
revoke execute on function public.enviar_pedido(uuid, text) from anon, public;
revoke execute on function public.entregar_pedido(uuid, numeric) from anon, public;
revoke execute on function public.cancelar_pedido(uuid, text) from anon, public;