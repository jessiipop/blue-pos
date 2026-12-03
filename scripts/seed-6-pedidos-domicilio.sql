update public.config_domicilio
set recibiendo_pedidos = true, pedido_minimo = 0
where id = 1;

do $$
declare
  v_cliente uuid;
  v_pid uuid;
  v_prod uuid;
  i int;
begin
  select u.id into v_cliente
  from auth.users u
  join public.perfiles p on p.id = u.id
  where p.rol in ('mesero', 'administrador')
  limit 1;

  if v_cliente is null then
    select u.id into v_cliente from auth.users u limit 1;
  end if;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_cliente)::text,
    true
  );

  for i in 1..8 loop
    select p.id into v_prod
    from public.productos p
    join public.existencias e on e.producto_id = p.id
    where p.activo
      and p.tipo in ('directo', 'preparado', 'combo')
      and e.cantidad >= 10
    order by p.nombre
    offset (i - 1)
    limit 1;

    if v_prod is null then
      select p.id into v_prod
      from public.productos p
      join public.existencias e on e.producto_id = p.id
      where p.activo and e.cantidad >= 1
      order by e.cantidad desc
      limit 1;
    end if;

    v_pid := public.crear_pedido_domicilio(
      jsonb_build_array(jsonb_build_object('producto_id', v_prod, 'cantidad', 1)),
      jsonb_build_object(
        'nombre_contacto', 'Kanban ' || i,
        'telefono', '555000' || i,
        'calle', 'Test',
        'numero', i::text,
        'colonia', 'Centro',
        'cp', '06600',
        'notas', 'UI 1440'
      ),
      case when i % 2 = 0 then 'efectivo' else 'tarjeta' end,
      case when i % 2 = 0 then 500::numeric else null end
    );

    raise notice 'pedido %', v_pid;
  end loop;
end;
$$;