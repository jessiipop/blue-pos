"use client";

import { TableroDomicilio } from "@/components/domicilio/TableroDomicilio";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function PedidosTableroPage() {
  return (
    <RequiereSesion>
      {(session) => <TableroDomicilio session={session} />}
    </RequiereSesion>
  );
}