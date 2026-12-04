import { GuardaDelivery } from "@/components/delivery/GuardaDelivery";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

export const metadata: Metadata = {
  title: "hoja lenta · Delivery",
  description: "Entregas a domicilio — hoja lenta.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};

export default function DeliveryRootLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <p role="status" className="px-6 py-12 text-[15px] text-salvia">
          Cargando…
        </p>
      }
    >
      <GuardaDelivery>{children}</GuardaDelivery>
    </Suspense>
  );
}