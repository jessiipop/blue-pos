-- Texto de horario para avisos en tienda cuando no recibimos pedidos en línea.

alter table public.config_domicilio
  add column if not exists horario_tienda_texto text not null default 'de 9:00 a 21:00, todos los días';

comment on column public.config_domicilio.horario_tienda_texto is
  'Horario mostrado al cliente cuando recibiendo_pedidos = false.';