"use client";

import { PagoPedidoTienda } from "@/components/tienda/PagoPedidoTienda";
import { RequiereSesion } from "@/components/RequiereSesion";
import { useParams, useSearchParams } from "next/navigation";

export default function PagarTiendaPage() {
  const params = useParams();
  const search = useSearchParams();
  const pedidoId = typeof params.pedidoId === "string" ? params.pedidoId : "";
  const stripeReturn = search.get("stripe_return") === "1";

  return (
    <RequiereSesion>
      {(session) => (
        <PagoPedidoTienda
          session={session}
          pedidoId={pedidoId}
          stripeReturn={stripeReturn}
        />
      )}
    </RequiereSesion>
  );
}