"use client";

import { PageShell } from "@/components/hoja-lenta/PageShell";
import { tarjetaClara } from "@/components/hoja-lenta/classes";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function MenuPage() {
  return (
    <RequiereSesion>
      {() => (
        <PageShell
          eyebrow="Cliente"
          title={
            <>
              Nuestro <i className="text-lima not-italic">menú</i>
            </>
          }
          titleCompact
        >
          <div className={`${tarjetaClara} mx-auto max-w-lg text-center`}>
            <p className="text-[15px] text-salvia">Próximamente</p>
          </div>
        </PageShell>
      )}
    </RequiereSesion>
  );
}