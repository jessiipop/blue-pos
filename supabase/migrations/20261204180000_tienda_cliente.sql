-- Tienda en línea: tipo de entrega (envío / recoger), RPC unificada y catálogo público.

alter table public.pedidos_domicilio
  add column if not exists tipo_entrega text not null default 'envio';

alter table public.pedidos_domicilio
  drop constraint if exists pedidos_domicilio_tipo_entrega;

alter table public.pedidos_domicilio
  add constraint pedidos_domicilio_tipo_entrega
  check (tipo_entrega in ('envio', 'recoger'));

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

create or replace function public.catalogo_cliente()
returns table (
  id uuid,
  nombre text,
  codigo text,
  tipo text,
  precio numeric,
  disponible boolean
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
    public.catalogo_cliente_disponible(p.id) as disponible
  from public.productos p
  where p.activo
    and p.tipo in ('directo', 'preparado', 'combo')
    and public.domicilio_precio_catalogo(p.id) is not null
  order by p.nombre;
$$;

grant execute on function public.catalogo_cliente() to anon, authenticated;
grant execute on function public.catalogo_cliente_disponible(uuid) to anon, authenticated;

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

create or replace function public.crear_pedido_domicilio(
  items jsonb,
  contacto jsonb,
  metodo_pago text,
  paga_con numeric default null
)
returns uuid
language sql
security definer
set search_path = public
as $$
  select public.crear_pedido_cliente(items, contacto, metodo_pago, 'envio', paga_con);
$$;

grant execute on function public.crear_pedido_cliente(jsonb, jsonb, text, text, numeric) to authenticated;
revoke execute on function public.crear_pedido_cliente(jsonb, jsonb, text, text, numeric) from anon;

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

  if v_ped.tipo_entrega = 'recoger' then
    raise exception
      'Los pedidos para recoger no pasan por en camino. Marca entregado desde Listo.';
  end if;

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

  if v_ped.tipo_entrega = 'recoger' then
    if v_ped.estado <> 'listo' then
      raise exception
        'Solo se puede entregar un pedido para recoger que esté listo (actual: %).',
        v_ped.estado;
    end if;
  elsif v_ped.estado <> 'en_camino' then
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