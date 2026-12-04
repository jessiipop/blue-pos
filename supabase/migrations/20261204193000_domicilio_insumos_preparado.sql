-- Preparados y combos: validar y descontar insumos (existencias), no el id del platillo.

create or replace function public.domicilio_requerimientos_venta(p_venta_id uuid)
returns table (producto_id uuid, cantidad numeric)
language sql
stable
security definer
set search_path = public
as $$
  with lineas as (
    select vl.producto_id, vl.cantidad, p.tipo
    from public.venta_lineas vl
    join public.productos p on p.id = vl.producto_id
    where vl.venta_id = p_venta_id
      and vl.producto_id is not null
  ),
  expandido as (
    select l.producto_id, l.cantidad as qty
    from lineas l
    where l.tipo = 'directo'
    union all
    select ri.insumo_id, l.cantidad * ri.cantidad as qty
    from lineas l
    join public.recetas r on r.producto_id = l.producto_id
    join public.receta_insumos ri on ri.receta_id = r.id
    where l.tipo = 'preparado'
    union all
    select cc.producto_id, l.cantidad * cc.cantidad as qty
    from lineas l
    join public.combo_componentes cc on cc.combo_id = l.producto_id
    where l.tipo = 'combo'
  )
  select e.producto_id, sum(e.qty) as cantidad
  from expandido e
  group by e.producto_id;
$$;

create or replace function public.catalogo_cliente_disponible(p_producto_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tipo text;
  v_stock numeric;
  v_min int;
  r record;
begin
  select p.tipo into v_tipo from public.productos p where p.id = p_producto_id;
  if v_tipo is null then
    return false;
  end if;

  if v_tipo = 'preparado' then
    for r in
      select ri.insumo_id, ri.cantidad as need
      from public.recetas rcp
      join public.receta_insumos ri on ri.receta_id = rcp.id
      where rcp.producto_id = p_producto_id
    loop
      select coalesce(e.cantidad, 0) into v_stock
      from public.existencias e
      where e.producto_id = r.insumo_id;
      if v_stock < r.need then
        return false;
      end if;
    end loop;
    return found;
  end if;

  if v_tipo <> 'combo' then
    select coalesce(e.cantidad, 0) into v_stock
    from public.productos p
    left join public.existencias e on e.producto_id = p.id
    where p.id = p_producto_id;
    return v_stock > 0;
  end if;

  v_min := null;
  for r in
    select cc.cantidad, coalesce(e.cantidad, 0) as stock
    from public.combo_componentes cc
    left join public.existencias e on e.producto_id = cc.producto_id
    where cc.combo_id = p_producto_id
  loop
    if r.cantidad <= 0 then
      return false;
    end if;
    v_min := least(
      coalesce(v_min, 2147483647),
      floor(r.stock / r.cantidad)::int
    );
  end loop;

  if v_min is null then
    return false;
  end if;

  return v_min > 0;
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
  v_nombre text;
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
    select p.tipo, p.nombre into v_tipo_prod, v_nombre
    from public.productos p
    where p.id = v_linea.producto_id;

    if v_tipo_prod = 'combo' then
      v_nota := format('Venta combo %s', v_nombre);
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
    elsif v_tipo_prod = 'preparado' then
      v_nota := format('Venta %s', coalesce(v_venta.folio, p_venta_id::text));
      for r in
        select ri.insumo_id as producto_id, v_linea.cantidad * ri.cantidad as qty
        from public.recetas rcp
        join public.receta_insumos ri on ri.receta_id = rcp.id
        where rcp.producto_id = v_linea.producto_id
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

-- Parche en crear_pedido_cliente: solo la sección de domicilio_req (función completa desde tienda).
create or replace function public.crear_pedido_cliente(
  items jsonb,
  contacto jsonb,
  metodo_pago text,
  tipo_entrega text default 'envio',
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
  v_tipo_entrega text;
  v_tiene_receta boolean;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Debes iniciar sesión para completar tu pedido.';
  end if;

  v_tipo_entrega := coalesce(nullif(trim(tipo_entrega), ''), 'envio');
  if v_tipo_entrega not in ('envio', 'recoger') then
    raise exception 'Tipo de entrega no válido. Usa envio o recoger.';
  end if;

  select * into v_cfg from public.config_domicilio where id = 1 for update;

  if not v_cfg.recibiendo_pedidos then
    raise exception 'En este momento no recibimos pedidos en línea.';
  end if;

  if nullif(trim(contacto->>'nombre_contacto'), '') is null
     or nullif(trim(contacto->>'telefono'), '') is null then
    raise exception 'Indica nombre y teléfono de contacto.';
  end if;

  v_cp := nullif(trim(contacto->>'cp'), '');

  if v_tipo_entrega = 'envio' then
    if coalesce(array_length(v_cfg.codigos_postales, 1), 0) > 0 then
      if v_cp is null or not (v_cp = any (v_cfg.codigos_postales)) then
        raise exception 'El código postal no está en la zona de entrega.';
      end if;
    end if;
    if nullif(trim(contacto->>'calle'), '') is null
       or nullif(trim(contacto->>'colonia'), '') is null then
      raise exception 'Para envío a domicilio indica calle y colonia.';
    end if;
    v_costo_envio := coalesce(v_cfg.costo_envio, 0);
  else
    v_costo_envio := 0;
    v_cp := null;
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
      raise exception 'El producto % no está disponible en la tienda.', v_producto.nombre;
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

  v_folio := 'D-' || lpad(nextval('public.pedidos_domicilio_folio_seq')::text, 4, '0');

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
    tipo_entrega,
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
    v_tipo_entrega,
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