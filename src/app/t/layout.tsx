import { CarritoTiendaProvider } from "@/context/CarritoTiendaContext";
import { GuardaTienda } from "@/components/tienda/GuardaTienda";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

export const metadata: Metadata = {
  title: "hoja lenta · Tienda",
  description: "Pide matcha y té — envío o recoger en la Condesa.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};

export default function TiendaRootLayout({ children }: { children: ReactNode }) {
  return (
    <CarritoTiendaProvider>
      <Suspense
        fallback={
          <p role="status" className="px-6 py-12 text-[15px] text-salvia">
            Cargando…
          </p>
        }
      >
        <GuardaTienda>{children}</GuardaTienda>
      </Suspense>
    </CarritoTiendaProvider>
  );
}