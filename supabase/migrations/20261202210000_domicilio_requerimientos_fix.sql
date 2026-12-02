-- domicilio_requerimientos_venta: sin tablas temporales (STABLE no permite CREATE TEMP).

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
    where l.tipo <> 'combo'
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