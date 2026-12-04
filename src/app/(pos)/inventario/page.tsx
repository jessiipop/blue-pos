"use client";

import { EntradasInventario } from "@/components/inventario/EntradasInventario";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function InventarioPage() {
  return (
    <RequiereSesion>
      {(session) => (
        <PageShell
          eyebrow="Almacén"
          title={
            <>
              Lo que <i className="text-lima not-italic">tenemos</i>
            </>
          }
          titleCompact
        >
          <EntradasInventario session={session} />
        </PageShell>
      )}
    </RequiereSesion>
  );
}