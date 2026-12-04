"use client";

import { MostradorTouch } from "@/components/mostrador/MostradorTouch";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function MostradorPage() {
  return (
    <RequiereSesion>
      {(_session) => (
        <PageShell
          layout="compact"
          eyebrow="Operación"
          title={
            <>
              <i className="text-lima not-italic">Mostrador</i>
            </>
          }
          titleCompact
          mainClassName="max-w-none gap-4 px-4 pb-6 pt-6 sm:px-6 min-h-0 overflow-y-auto lg:overflow-hidden"
        >
          <MostradorTouch />
        </PageShell>
      )}
    </RequiereSesion>
  );
}