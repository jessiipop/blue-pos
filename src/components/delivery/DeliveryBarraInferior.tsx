"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function DeliveryBarraInferior() {
  const pathname = usePathname();
  const enLista = pathname === "/" || pathname === "";
  const enEntrega = pathname.startsWith("/entrega/");

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-white px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden"
      aria-label="Navegación repartidor"
    >
      <div className="mx-auto flex max-w-lg gap-2">
        <Link
          href="/"
          className={`flex min-h-[48px] flex-1 items-center justify-center rounded-full text-[14px] font-semibold ${
            enLista ? "bg-lima text-bosque" : "text-salvia ring-1 ring-borde"
          }`}
          aria-current={enLista ? "page" : undefined}
        >
          Mis entregas
        </Link>
        {enEntrega ? (
          <span className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-crema text-[14px] font-semibold text-salvia ring-1 ring-borde">
            En ruta
          </span>
        ) : null}
      </div>
    </nav>
  );
}