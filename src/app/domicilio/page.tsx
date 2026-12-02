"use client";

import { TableroDomicilio } from "@/components/domicilio/TableroDomicilio";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function DomicilioPage() {
  return (
    <main className="app-main app-main--pos">
      <RequiereSesion>
        {(session) => <TableroDomicilio session={session} />}
      </RequiereSesion>
    </main>
  );
}