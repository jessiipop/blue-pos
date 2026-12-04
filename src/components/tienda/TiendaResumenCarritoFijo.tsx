"use client";

import { useCarritoTienda } from "@/context/CarritoTiendaContext";
import { btnLima } from "@/components/hoja-lenta/classes";
import { formatoMoneda } from "@/lib/domicilio/formato";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Resumen rápido sobre la barra inferior en móvil (menú). */
export function TiendaResumenCarritoFijo() {
  const pathname = usePathname();
  const { lineas, subtotal } = useCarritoTienda();

  if (lineas.length === 0) return null;
  if (pathname === "/carrito" || pathname === "/checkout") return null;

  return (
    <div
      className="fixed inset-x-0 z-30 flex items-center justify-between gap-3 border-t border-borde bg-crema px-4 py-3 md:hidden"
      style={{
        bottom: "calc(3.25rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div className="min-w-0">
        <p className="text-[12px] text-salvia">
          {lineas.length} artículo{lineas.length === 1 ? "" : "s"}
        </p>
        <p className="font-serif text-[22px] text-bosque">{formatoMoneda(subtotal)}</p>
      </div>
      <Link href="/carrito" className={`${btnLima} shrink-0 min-h-[44px]`}>
        Ver carrito
      </Link>
    </div>
  );
}