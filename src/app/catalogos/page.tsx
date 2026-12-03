"use client";

import { PageShell } from "@/components/hoja-lenta/PageShell";
import { btnPrincipal, tarjetaClara } from "@/components/hoja-lenta/classes";
import Link from "next/link";

const SECCIONES = [
  {
    href: "/catalogos/lista",
    titulo: "Lista de productos",
    detalle: "Vista compartida para combos, inventario y ventas (solo lectura).",
  },
  {
    href: "/catalogos/categorias",
    titulo: "Categorías",
    detalle: "Agrupa productos y define el orden en listas.",
  },
  {
    href: "/catalogos/unidades",
    titulo: "Unidades",
    detalle: "Pieza, gramo, mililitro… con abreviatura.",
  },
  {
    href: "/catalogos/productos",
    titulo: "Productos",
    detalle: "Alta y edición: directo, preparado, insumo o combo.",
  },
  {
    href: "/catalogos/cajas",
    titulo: "Cajas",
    detalle: "Puntos de cobro activos para ventas.",
  },
] as const;

export default function CatalogosHubPage() {
  return (
    <PageShell
      eyebrow="Catálogo"
      title={
        <>
          Tablas <i className="text-lima not-italic">maestras</i>
        </>
      }
      titleCompact
    >
      <ul className="grid gap-4 sm:grid-cols-2">
        {SECCIONES.map((seccion) => (
          <li key={seccion.href} className={tarjetaClara}>
            <h2 className="font-serif text-[22px] text-bosque">{seccion.titulo}</h2>
            <p className="text-[13px] text-salvia">{seccion.detalle}</p>
            <Link href={seccion.href} className={`${btnPrincipal} mt-3 inline-flex`}>
              Abrir
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}