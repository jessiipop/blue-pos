"use client";

import { ListaProductosCatalogo } from "@/components/catalogo/ListaProductosCatalogo";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import { Suspense } from "react";

export default function CatalogosListaPage() {
  return (
    <PageShell
      eyebrow="Catálogo"
      title={
        <>
          Lista <i className="text-lima not-italic">activa</i>
        </>
      }
      titleCompact
    >
      <Suspense
        fallback={
          <p className="text-[15px] text-salvia" role="status">
            Cargando catálogo…
          </p>
        }
      >
        <ListaProductosCatalogo />
      </Suspense>
    </PageShell>
  );
}