-- Módulo pedidos a domicilio: ventas.canal, tablas, eventos, config, RLS y realtime.

-- Canal de venta (mostrador | domicilio)
alter table public.ventas
  add column if not exists canal text not null default 'mostrador';

alter table public.ventas
  drop constraint if exists ventas_canal;

alter table public.ventas
  add constraint ventas_canal check (canal in ('mostrador', 'domicilio'));

-- Pedido de domicilio (1:1 con venta)
create table public.pedidos_domicilio (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null unique references public.ventas (id) on delete cascade,
  cliente_id uuid not null references public.perfiles (id),
  estado text not null default 'pendiente',
  nombre_contacto text,
  telefono text,
  calle text,
  numero text,
  colonia text,
  cp text,
  referencias text,
  notas text,
  metodo_pago text,
  pago_estado text not null default 'pendiente',
  stripe_payment_intent_id text,
  paga_con numeric(12, 2),
  subtotal numeric(12, 2),
  costo_envio numeric(12, 2),
  total numeric(12, 2),
  tiempo_estimado_min integer,
  repartidor text,
  motivo_rechazo text,
  created_at timestamptz not null default now(),
  aceptado_at timestamptz,
  listo_at timestamptz,
  en_camino_at timestamptz,
  entregado_at timestamptz,
  cancelado_at timestamptz,
  constraint pedidos_domicilio_estado check (
    estado in (
      'pendiente',
      'en_preparacion',
      'listo',
      'en_camino',
      'entregado',
      'rechazado',
      'cancelado'
    )
  ),
  constraint pedidos_domicilio_metodo_pago check (
    metodo_pago is null or metodo_pago in ('tarjeta', 'efectivo')
  ),
  constraint pedidos_domicilio_pago_estado check (
    pago_estado in ('pendiente', 'autorizado', 'pagado', 'liberado', 'reembolsado')
  )
);

create index pedidos_domicilio_estado_created_at_idx
  on public.pedidos_domicilio (estado, created_at desc);

create index pedidos_domicilio_cliente_id_idx
  on public.pedidos_domicilio (cliente_id);

-- Historial de cambios de estado
create table public.pedido_domicilio_eventos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_domicilio (id) on delete cascade,
  estado_anterior text,
  estado_nuevo text not null,
  usuario_id uuid references public.perfiles (id),
  nota text,
  created_at timestamptz not null default now()
);

create or replace function public.pedido_domicilio_registrar_evento()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.pedido_domicilio_eventos (
      pedido_id,
      estado_anterior,
      estado_nuevo,
      usuario_id
    )
    values (new.id, null, new.estado, auth.uid());
    return new;
  end if;

  if tg_op = 'UPDATE' and old.estado is distinct from new.estado then
    insert into public.pedido_domicilio_eventos (
      pedido_id,
      estado_anterior,
      estado_nuevo,
      usuario_id
    )
    values (new.id, old.estado, new.estado, auth.uid());
  end if;

  return new;
end;
$$;

create trigger pedidos_domicilio_trg_evento
  after insert or update on public.pedidos_domicilio
  for each row execute function public.pedido_domicilio_registrar_evento();

-- Configuración global (una sola fila)
create table public.config_domicilio (
  id smallint primary key check (id = 1),
  recibiendo_pedidos boolean not null default false,
  costo_envio numeric(12, 2),
  pedido_minimo numeric(12, 2),
  tiempo_base_min integer not null default 30,
  codigos_postales text[] not null default '{}'
);

insert into public.config_domicilio (id)
values (1)
on conflict (id) do nothing;

-- Realtime
alter publication supabase_realtime add table public.pedidos_domicilio;

-- Grants
grant select, insert, update, delete on public.pedidos_domicilio to authenticated;
grant select, insert, update, delete on public.pedido_domicilio_eventos to authenticated;
grant select on public.config_domicilio to anon, authenticated;
grant insert, update, delete on public.config_domicilio to authenticated;

-- RLS
alter table public.pedidos_domicilio enable row level security;
alter table public.pedido_domicilio_eventos enable row level security;
alter table public.config_domicilio enable row level security;

create policy pedidos_domicilio_personal on public.pedidos_domicilio
  for all to authenticated
  using (public.es_personal())
  with check (public.es_personal());

create policy pedidos_domicilio_cliente_select on public.pedidos_domicilio
  for select to authenticated
  using (cliente_id = auth.uid());

create policy pedido_domicilio_eventos_personal on public.pedido_domicilio_eventos
  for all to authenticated
  using (public.es_personal())
  with check (public.es_personal());

create policy pedido_domicilio_eventos_cliente_select on public.pedido_domicilio_eventos
  for select to authenticated
  using (
    exists (
      select 1
      from public.pedidos_domicilio pd
      where pd.id = pedido_id
        and pd.cliente_id = auth.uid()
    )
  );

create policy config_domicilio_lectura on public.config_domicilio
  for select to anon, authenticated
  using (true);

create policy config_domicilio_admin on public.config_domicilio
  for all to authenticated
  using (public.es_admin())
  with check (public.es_admin());

-- Cliente: líneas de venta de sus pedidos a domicilio
create policy venta_lineas_cliente_domicilio_select on public.venta_lineas
  for select to authenticated
  using (
    exists (
      select 1
      from public.pedidos_domicilio pd
      where pd.venta_id = venta_lineas.venta_id
        and pd.cliente_id = auth.uid()
    )
  );