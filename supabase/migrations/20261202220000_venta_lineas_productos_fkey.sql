-- FKs para joins PostgREST: venta_lineas → productos, pagos → ventas.

do $$
declare
  v_huerfanos bigint;
begin
  select count(*) into v_huerfanos
  from public.venta_lineas vl
  where vl.producto_id is not null
    and not exists (
      select 1 from public.productos p where p.id = vl.producto_id
    );

  if v_huerfanos > 0 then
    raise exception
      'Hay % fila(s) en venta_lineas con producto_id inexistente en productos. Corrígelas antes de aplicar esta migración.',
      v_huerfanos;
  end if;
end;
$$;

do $$
declare
  v_huerfanos bigint;
begin
  select count(*) into v_huerfanos
  from public.pagos pg
  where pg.venta_id is not null
    and not exists (
      select 1 from public.ventas v where v.id = pg.venta_id
    );

  if v_huerfanos > 0 then
    raise exception
      'Hay % fila(s) en pagos con venta_id inexistente en ventas.',
      v_huerfanos;
  end if;
end;
$$;

alter table public.venta_lineas
  drop constraint if exists venta_lineas_producto_id_fkey;

alter table public.venta_lineas
  add constraint venta_lineas_producto_id_fkey
  foreign key (producto_id) references public.productos (id) on delete restrict;

alter table public.pagos
  drop constraint if exists pagos_venta_id_fkey;

alter table public.pagos
  add constraint pagos_venta_id_fkey
  foreign key (venta_id) references public.ventas (id) on delete restrict;

notify pgrst, 'reload schema';