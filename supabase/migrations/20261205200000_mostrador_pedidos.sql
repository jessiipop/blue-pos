-- Mostrador: catálogo con categoría, alta de pedido cobrado → kanban domicilio.

create or replace function public.catalogo_mostrador()
returns table (
  id uuid,
  nombre text,
  codigo text,
  tipo text,
  precio numeric,
  disponible boolean,
  categoria_id uuid,
  categoria_nombre text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.nombre,
    p.codigo,
    p.tipo,
    public.domicilio_precio_catalogo(p.id) as precio,
    public.catalogo_cliente_disponible(p.id) as disponible,
    p.categoria_id,
    coalesce(c.nombre, 'Sin categoría') as categoria_nombre
  from public.productos p
  left join public.categorias c on c.id = p.categoria_id
  where p.activo
    and p.tipo in ('directo', 'preparado', 'combo')
    and public.domicilio_precio_catalogo(p.id) is not null
  order by coalesce(c.nombre, 'Sin categoría'), p.nombre;
$$;

revoke all on function public.catalogo_mostrador() from public;
grant execute on function public.catalogo_mostrador() to authenticated;

create or replace function public.crear_pedido_mostrador(
  items jsonb,
  contacto jsonb default '{}'::jsonb,
  metodo_pago text default 'efectivo',
  p_monto_recibido numeric default null,
  p_notas text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_item jsonb;
  v_producto_id uuid;
  v_cantidad numeric;
  v_producto public.productos%rowtype;
  v_precio numeric(12, 2);
  v_subtotal numeric(12, 2) := 0;
  v_total numeric(12, 2);
  v_venta_id uuid;
  v_pedido_id uuid;
  v_folio text;
  v_nota text;
  req record;
  v_stock numeric;
  v_tiene_receta boolean;
  v_nombre text;
  v_telefono text;
  v_notas text;
  v_metodo text;
begin
  perform public.domicilio_assert_personal();

  v_uid := auth.uid();
  v_metodo := nullif(trim(metodo_pago), '');

  if v_metodo not in ('efectivo', 'tarjeta') then
    raise exception 'En mostrador el pago debe ser efectivo o tarjeta (terminal).';
  end if;

  v_nombre := coalesce(nullif(trim(contacto->>'nombre_contacto'), ''), 'En local');
  v_telefono := coalesce(nullif(trim(contacto->>'telefono'), ''), '0000000000');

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
      raise exception 'El producto % no está disponible.', v_producto.nombre;
    end if;

    v_precio := public.domicilio_precio_catalogo(v_producto_id);
    if v_precio is null or v_precio < 0 then
      raise exception 'El producto % no tiene precio en catálogo.', v_producto.nombre;
    end if;

    if not public.catalogo_cliente_disponible(v_producto_id) then
      raise exception 'Stock insuficiente para %.', v_producto.nombre;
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
    elsif v_producto.tipo = 'preparado' then
      v_tiene_receta := false;
      for req in
        select ri.insumo_id as producto_id, v_cantidad * ri.cantidad as qty
        from public.recetas rcp
        join public.receta_insumos ri on ri.receta_id = rcp.id
        where rcp.producto_id = v_producto_id
      loop
        v_tiene_receta := true;
        insert into domicilio_req as d (producto_id, cantidad)
        values (req.producto_id, req.qty)
        on conflict (producto_id) do update
        set cantidad = d.cantidad + excluded.cantidad;
      end loop;
      if not v_tiene_receta then
        raise exception 'El producto % no tiene receta definida.', v_producto.nombre;
      end if;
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

  v_total := v_subtotal;

  if v_metodo = 'efectivo' then
    if p_monto_recibido is null or p_monto_recibido < v_total then
      raise exception
        'El monto recibido debe ser al menos el total del pedido (%).',
        v_total;
    end if;
  end if;

  v_notas := nullif(trim(p_notas), '');
  if v_notas is not null then
    v_notas := 'Mostrador · ' || v_notas;
  else
    v_notas := 'Mostrador';
  end if;

  v_folio := 'D-' || lpad(nextval('public.pedidos_domicilio_folio_seq')::text, 4, '0');

  insert into public.ventas (folio, estado, canal, total)
  values (v_folio, 'cobrada', 'domicilio', v_total)
  returning id into v_venta_id;

  insert into public.venta_lineas (venta_id, producto_id, cantidad, precio_unitario, notas)
  select v_venta_id, dl.producto_id, dl.cantidad, dl.precio_unitario, dl.notas
  from domicilio_lineas dl;

  insert into public.pagos (venta_id, metodo, monto)
  values (v_venta_id, v_metodo, v_total);

  insert into public.pedidos_domicilio (
    venta_id,
    cliente_id,
    estado,
    tipo_entrega,
    nombre_contacto,
    telefono,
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
    'recoger',
    v_nombre,
    v_telefono,
    v_notas,
    v_metodo,
    'pagado',
    case when v_metodo = 'efectivo' then p_monto_recibido else null end,
    v_subtotal,
    0,
    v_total
  )
  returning id into v_pedido_id;

  return v_pedido_id;
end;
$$;

revoke all on function public.crear_pedido_mostrador(jsonb, jsonb, text, numeric, text) from public;
grant execute on function public.crear_pedido_mostrador(jsonb, jsonb, text, numeric, text) to authenticated;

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

  if v_ped.pago_estado = 'pagado' then
    update public.pedidos_domicilio
    set estado = 'entregado', entregado_at = now()
    where id = p_pedido_id;
    return;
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
    raise exception 'El pedido con tarjeta debe estar pagado antes de entregar.';
  end if;

  raise exception 'Método de pago no válido para entregar.';
end;
$$;