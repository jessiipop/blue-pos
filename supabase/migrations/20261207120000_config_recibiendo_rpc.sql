-- Mesero y administrador pueden pausar/reanudar pedidos en línea sin abrir configuración completa.

create or replace function public.config_domicilio_set_recibiendo(p_activo boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_personal() then
    raise exception 'Solo personal del restaurante puede cambiar pedidos en línea';
  end if;

  update public.config_domicilio
  set recibiendo_pedidos = p_activo
  where id = 1;

  if not found then
    raise exception 'No existe la configuración de domicilio (id = 1)';
  end if;
end;
$$;

grant execute on function public.config_domicilio_set_recibiendo(boolean) to authenticated;