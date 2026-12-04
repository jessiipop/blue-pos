import { AuthContinuarSesion } from "@/components/auth/AuthContinuarSesion";
import { Suspense } from "react";

export default function AuthContinuarDeliveryPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="px-6 py-16 text-[15px] text-salvia">
          Cargando…
        </p>
      }
    >
      <AuthContinuarSesion />
    </Suspense>
  );
}