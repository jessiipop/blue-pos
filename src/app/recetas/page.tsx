"use client";

import { RecetasVista } from "@/components/recetas/RecetasVista";
import { PageShell } from "@/components/hoja-lenta/PageShell";

export default function RecetasPage() {
  return (
    <PageShell
      eyebrow="Cocina"
      title={
        <>
          Nuestras <i className="text-lima not-italic">recetas</i>
        </>
      }
    >
      <RecetasVista />
    </PageShell>
  );
}