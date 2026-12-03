select v.folio, p.estado, p.created_at
from public.pedidos_domicilio p
join public.ventas v on v.id = p.venta_id
where p.estado in ('pendiente', 'en_preparacion', 'listo', 'en_camino')
order by p.created_at desc
limit 20;

select folio, count(*)::int as veces
from public.ventas
where folio is not null
group by folio
having count(*) > 1;