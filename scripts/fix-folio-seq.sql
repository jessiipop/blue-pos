select setval(
  'public.pedidos_domicilio_folio_seq',
  greatest(
    1,
    coalesce(
      (
        select max((regexp_match(v.folio, '^D-([0-9]{4})$'))[1]::bigint)
        from public.ventas v
        where v.canal = 'domicilio'
      ),
      0
    ) + 1
  ),
  false
);