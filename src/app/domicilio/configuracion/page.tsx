"use client";

import { ConfiguracionDomicilio } from "@/components/domicilio/ConfiguracionDomicilio";
import { RequiereSesion } from "@/components/RequiereSesion";
import { usePerfilRol } from "@/context/PerfilRolContext";
import { ROL_ADMINISTRADOR, rutaInicioPorRol } from "@/lib/roles";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ConfiguracionDomicilioPage() {
  const { rol, cargando } = usePerfilRol();
  const router = useRouter();

  useEffect(() => {
    if (cargando || !rol) return;
    if (rol !== ROL_ADMINISTRADOR) {
      router.replace(rutaInicioPorRol(rol));
    }
  }, [cargando, rol, router]);

  if (cargando || rol !== ROL_ADMINISTRADOR) {
    return (
      <main className="app-main">
        <p role="status" className="text-sm text-muted">
          Verificando acceso…
        </p>
      </main>
    );
  }

  return (
    <main className="app-main">
      <RequiereSesion>{() => <ConfiguracionDomicilio />}</RequiereSesion>
    </main>
  );
}