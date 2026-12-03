-- Folios consecutivos cortos para ventas de domicilio (D-0001, D-0002, …).

create sequence if not exists public.pedidos_domicilio_folio_seq;

-- Arranca después del mayor folio numérico D-#### ya usado en domicilio.
select setval(
  'public.pedidos_domicilio_folio_seq',
  greatest(
    1,
    coalesce(
      (
        select max((regexp_match(v.folio, '^D-([0-9]{4})$'))[1]::bigint)
        from public.ventas v
        where v.canal = 'domicilio'
      ),
      0
    ) + 1
  ),
  false
);

-- Históricos con folio timestamp duplicado: sufijo corto para poder aplicar unique.
update public.ventas v
set folio = v.folio || '-' || left(replace(v.id::text, '-', ''), 4)
where v.id in (
  select id
  from (
    select
      id,
      row_number() over (partition by folio order by created_at nulls last, id) as rn
    from public.ventas
    where folio is not null
  ) ranked
  where rn > 1
);

create unique index if not exists ventas_folio_unique
  on public.ventas (folio)
  where folio is not null;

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