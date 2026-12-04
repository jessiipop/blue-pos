-- El cliente debe ver el folio D-#### de su pedido (join ventas en Mis pedidos / pago).

create policy ventas_cliente_pedido_select on public.ventas
  for select to authenticated
  using (
    exists (
      select 1
      from public.pedidos_domicilio pd
      where pd.venta_id = ventas.id
        and pd.cliente_id = auth.uid()
    )
  );