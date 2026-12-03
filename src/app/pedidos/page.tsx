"use client";

import { PageShell } from "@/components/hoja-lenta/PageShell";
import { PuntoVenta } from "@/components/ventas/PuntoVenta";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function PedidosPage() {
  return (
    <RequiereSesion>
      {(session) => (
        <PageShell
          eyebrow="Mostrador"
          title={
            <>
              Nueva <i className="text-lima not-italic">venta</i>
            </>
          }
          titleCompact
          mainClassName="max-w-none gap-4 px-4 pb-12 pt-6 sm:px-6"
        >
          <PuntoVenta key={session.access_token} session={session} />
        </PageShell>
      )}
    </RequiereSesion>
  );
}