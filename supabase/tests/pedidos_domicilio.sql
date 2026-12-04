-- Prueba manual del flujo de pedidos a domicilio (SQL Editor o: supabase db query -f).
-- Usa ROLLBACK al final para no dejar datos de prueba; cambia a COMMIT si quieres conservarlos.

begin;

-- ---------------------------------------------------------------------------
-- Config y referencias (datos del seed.sql)
-- ---------------------------------------------------------------------------
update public.config_domicilio
set
  recibiendo_pedidos = true,
  costo_envio = 35,
  pedido_minimo = 0,
  codigos_postales = array['01000', '06600']
where id = 1;

-- Simular sesión (reemplaza si usas otro usuario cliente)
do $$
declare
  v_cliente uuid;
  v_admin uuid;
begin
  select u.id into v_cliente
  from auth.users u
  join public.perfiles p on p.id = u.id
  where p.rol = 'cliente'
  order by u.created_at
  limit 1;

  if v_cliente is null then
    select u.id into v_admin
    from auth.users u
    join public.perfiles p on p.id = u.id
    where p.rol = 'administrador'
    limit 1;
    v_cliente := v_admin;
  end if;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_cliente)::text,
    true
  );
end;
$$;

create temp table domicilio_test_existencias as
select e.producto_id, p.nombre, e.cantidad
from public.existencias e
join public.productos p on p.id = e.producto_id
order by p.nombre;

select 'existencias_antes' as etiqueta, * from domicilio_test_existencias;

-- ---------------------------------------------------------------------------
-- Flujo completo: crear → aceptar → listo → enviar → entregar (efectivo)
-- ---------------------------------------------------------------------------
do $$
declare
  v_pedido uuid;
  v_personal uuid;
begin
  v_pedido := public.crear_pedido_domicilio(
    jsonb_build_array(
      jsonb_build_object(
        'producto_id', 'd4000001-0001-4001-8001-000000000001',
        'cantidad', 2
      ),
      jsonb_build_object(
        'producto_id', 'd4000001-0001-4001-8001-000000000005',
        'cantidad', 1
      )
    ),
    jsonb_build_object(
      'nombre_contacto', 'Cliente prueba',
      'telefono', '5551234567',
      'calle', 'Av. Reforma',
      'numero', '100',
      'colonia', 'Centro',
      'cp', '06600',
      'referencias', 'Portón azul',
      'notas', 'Sin picante'
    ),
    'efectivo',
    500
  );

  raise notice 'Pedido creado: %', v_pedido;

  select u.id into v_personal
  from auth.users u
  join public.perfiles p on p.id = u.id
  where p.rol in ('mesero', 'administrador')
  limit 1;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_personal)::text,
    true
  );

  perform public.aceptar_pedido(v_pedido, 45);
  perform public.marcar_listo(v_pedido);
  perform public.enviar_pedido(v_pedido, 'Repartidor prueba');
  perform public.entregar_pedido(v_pedido, 500);

  raise notice 'Flujo entregado OK: %', v_pedido;
end;
$$;

select 'existencias_despues_entrega' as etiqueta, e.producto_id, p.nombre, e.cantidad,
       t.cantidad as antes,
       e.cantidad - t.cantidad as delta
from public.existencias e
join public.productos p on p.id = e.producto_id
left join domicilio_test_existencias t on t.producto_id = e.producto_id
order by p.nombre;

-- ---------------------------------------------------------------------------
-- Pedido rechazado (no debe mover existencias)
-- ---------------------------------------------------------------------------
do $$
declare
  v_pedido uuid;
  v_personal uuid;
  v_agua_antes numeric;
  v_agua_despues numeric;
begin
  select cantidad into v_agua_antes
  from public.existencias
  where producto_id = 'd4000001-0001-4001-8001-000000000001';

  select u.id into v_personal
  from auth.users u
  join public.perfiles p on p.id = u.id
  where p.rol in ('mesero', 'administrador')
  limit 1;

  perform set_config(
    'request.jwt.claims',
    json_build_object(
      'sub', (select id from auth.users order by created_at limit 1)
    )::text,
    true
  );

  v_pedido := public.crear_pedido_domicilio(
    jsonb_build_array(
      jsonb_build_object(
        'producto_id', 'd4000001-0001-4001-8001-000000000001',
        'cantidad', 1
      )
    ),
    jsonb_build_object(
      'nombre_contacto', 'Rechazo test',
      'telefono', '5550000000',
      'calle', 'Calle',
      'numero', '1',
      'colonia', 'Col',
      'cp', '06600'
    ),
    'tarjeta',
    null
  );

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_personal)::text,
    true
  );

  perform public.rechazar_pedido(v_pedido, 'Fuera de horario');

  select cantidad into v_agua_despues
  from public.existencias
  where producto_id = 'd4000001-0001-4001-8001-000000000001';

  if v_agua_antes <> v_agua_despues then
    raise exception 'El rechazo no debería cambiar existencias (antes %, después %).',
      v_agua_antes, v_agua_despues;
  end if;

  raise notice 'Rechazo OK sin cambio de stock. Pedido: %', v_pedido;
end;
$$;

select 'eventos_rechazo' as etiqueta, pe.estado_anterior, pe.estado_nuevo, pe.created_at
from public.pedido_domicilio_eventos pe
join public.pedidos_domicilio pd on pd.id = pe.pedido_id
where pd.estado = 'rechazado'
order by pe.created_at;

-- ---------------------------------------------------------------------------
-- Recoger en tienda: sin envío, listo → por entregar → entregar
-- ---------------------------------------------------------------------------
do $$
declare
  v_pedido uuid;
  v_agua_antes numeric;
begin
  select cantidad into v_agua_antes
  from public.existencias
  where producto_id = 'd4000001-0001-4001-8001-000000000001';

  v_pedido := public.crear_pedido_cliente(
    jsonb_build_array(
      jsonb_build_object(
        'producto_id', 'd4000001-0001-4001-8001-000000000001',
        'cantidad', 1
      )
    ),
    jsonb_build_object(
      'nombre_contacto', 'Recoger Prueba',
      'telefono', '5550001111'
    ),
    'en_tienda',
    'recoger',
    null
  );

  if not exists (
    select 1 from public.pedidos_domicilio
    where id = v_pedido
      and tipo_entrega = 'recoger'
      and costo_envio = 0
  ) then
    raise exception 'Pedido recoger: tipo_entrega o costo_envio incorrecto.';
  end if;

  perform public.aceptar_pedido(v_pedido, 25);
  perform public.marcar_listo(v_pedido);

  perform public.enviar_pedido(v_pedido, '');

  if not exists (
    select 1 from public.pedidos_domicilio
    where id = v_pedido and estado = 'en_camino'
  ) then
    raise exception 'El pedido recoger debe estar en por entregar.';
  end if;

  perform public.entregar_pedido(v_pedido, 500, 'efectivo');

  if not exists (
    select 1 from public.pedidos_domicilio where id = v_pedido and estado = 'entregado'
  ) then
    raise exception 'El pedido recoger no quedó entregado.';
  end if;

  raise notice 'Pedido recoger OK: %', v_pedido;
end;
$$;

-- ---------------------------------------------------------------------------
-- Mostrador: cobro al crear → cocina → entregar sin segundo cobro
-- ---------------------------------------------------------------------------
do $$
declare
  v_staff uuid;
  v_pedido uuid;
  v_total numeric;
begin
  select u.id into v_staff
  from auth.users u
  join public.perfiles p on p.id = u.id
  where p.rol in ('mesero', 'administrador')
  order by u.created_at
  limit 1;

  if v_staff is null then
    raise notice 'Sin mesero/admin: omitiendo prueba mostrador.';
    return;
  end if;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_staff)::text,
    true
  );

  v_pedido := public.crear_pedido_mostrador(
    jsonb_build_array(
      jsonb_build_object(
        'producto_id', 'd4000001-0001-4001-8001-000000000001',
        'cantidad', 1
      )
    ),
    jsonb_build_object('nombre_contacto', 'Cliente mostrador'),
    'efectivo',
    500,
    null
  );

  select total into v_total from public.pedidos_domicilio where id = v_pedido;

  if not exists (
    select 1 from public.pedidos_domicilio
    where id = v_pedido and estado = 'pendiente' and pago_estado = 'pagado'
  ) then
    raise exception 'Mostrador: pedido debe estar pendiente y pagado.';
  end if;

  perform public.aceptar_pedido(v_pedido, 15);
  perform public.marcar_listo(v_pedido);
  perform public.enviar_pedido(v_pedido, '');

  perform public.entregar_pedido(v_pedido, null, null);

  if not exists (
    select 1 from public.pedidos_domicilio where id = v_pedido and estado = 'entregado'
  ) then
    raise exception 'Mostrador: no quedó entregado.';
  end if;

  raise notice 'Pedido mostrador OK: %', v_pedido;
end;
$$;

-- ---------------------------------------------------------------------------
-- Delivery: código al enviar envío tarjeta pagada; confirmar con delivery_confirmar_entrega
-- ---------------------------------------------------------------------------
-- Tras enviar_pedido en un envío con tarjeta pagada, codigo_entrega no es null.
-- delivery_confirmar_entrega(pedido_id, codigo) → estado entregado (rol repartidor o personal).

-- ---------------------------------------------------------------------------
-- Tarjeta: aceptar exige pago (sin Stripe en SQL; probar cobro con tarjetas de prueba en la app)
-- ---------------------------------------------------------------------------
-- 1. crear_pedido_domicilio(..., 'tarjeta', null) → pago_estado pendiente.
-- 2. aceptar_pedido debe fallar hasta domicilio_completar_pago_tarjeta o flujo /api/domicilio/stripe/*.
-- 3. Local: stripe listen --forward-to localhost:3000/api/stripe/webhook
--    y variables STRIPE_* + SUPABASE_SERVICE_ROLE_KEY en .env.local (ver README).

rollback;