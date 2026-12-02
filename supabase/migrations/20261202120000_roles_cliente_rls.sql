-- Roles: agrega "cliente", lo vuelve el default y mueve la autorización
-- a Postgres (RLS) para que no dependa solo del frontend.

-- 1. Rol "cliente" y default seguro
alter table public.perfiles drop constraint if exists perfiles_rol;

alter table public.perfiles
  add constraint perfiles_rol
  check (rol in ('cliente', 'mesero', 'administrador'));

alter table public.perfiles alter column rol set default 'cliente';

-- 2. Trigger de registro: todo usuario nuevo nace como "cliente"
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = new.id;

  insert into public.perfiles (id, nombre, rol)
  values (new.id, new.raw_user_meta_data ->> 'nombre', 'cliente')
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 3. Funciones auxiliares para las políticas
create or replace function public.rol_actual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select rol from public.perfiles where id = auth.uid()),
    'cliente'
  );
$$;

create or replace function public.es_personal()
returns boolean
language sql
stable
set search_path = public
as $$
  select public.rol_actual() in ('mesero', 'administrador');
$$;

create or replace function public.es_admin()
returns boolean
language sql
stable
set search_path = public
as $$
  select public.rol_actual() = 'administrador';
$$;

-- 4. Nadie puede subirse de rol a sí mismo
create or replace function public.proteger_cambio_rol()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.rol is distinct from old.rol
     and auth.uid() is not null
     and not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar roles';
  end if;
  return new;
end;
$$;

drop trigger if exists perfiles_proteger_rol on public.perfiles;
create trigger perfiles_proteger_rol
  before update on public.perfiles
  for each row execute function public.proteger_cambio_rol();

-- 5. RLS de perfiles: cada quien ve el suyo; el personal ve todos
drop policy if exists perfiles_authenticated_all on public.perfiles;

create policy perfiles_select on public.perfiles
  for select to authenticated
  using (id = auth.uid() or public.es_personal());

create policy perfiles_update on public.perfiles
  for update to authenticated
  using (id = auth.uid() or public.es_admin())
  with check (id = auth.uid() or public.es_admin());

-- 6. Tablas de operación: solo personal (mesero / administrador)
drop policy if exists ventas_authenticated_all on public.ventas;
drop policy if exists venta_lineas_authenticated_all on public.venta_lineas;
drop policy if exists pagos_authenticated_all on public.pagos;
drop policy if exists cancelaciones_authenticated_all on public.cancelaciones;
drop policy if exists existencias_authenticated_all on public.existencias;
drop policy if exists movimientos_authenticated_all on public.movimientos_inventario;

do $$
declare
  t text;
begin
  foreach t in array array[
    'ventas', 'venta_lineas', 'pagos', 'cancelaciones',
    'existencias', 'movimientos_inventario'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.es_personal()) with check (public.es_personal())',
      t || '_personal', t
    );
  end loop;
end;
$$;

-- 7. Catálogos: todos leen, solo admin escribe
do $$
declare
  t text;
begin
  foreach t in array array[
    'categorias', 'unidades', 'productos', 'cajas',
    'recetas', 'receta_insumos', 'combo_componentes'
  ] loop
    execute format('revoke insert, update, delete on public.%I from anon', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (true)',
      t || '_lectura', t
    );
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.es_admin()) with check (public.es_admin())',
      t || '_admin', t
    );
  end loop;
end;
$$;