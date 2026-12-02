"use client";

import { ConfiguracionDomicilio } from "@/components/domicilio/ConfiguracionDomicilio";
import { PageShell } from "@/components/hoja-lenta/PageShell";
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
      <p role="status" className="mx-auto max-w-[1240px] px-6 py-12 text-[15px] text-salvia">
        Verificando acceso…
      </p>
    );
  }

  return (
    <RequiereSesion>
      {() => (
        <PageShell
          eyebrow="Cocina y entrega"
          title={
            <>
              Ajustes <i className="text-lima not-italic">domicilio</i>
            </>
          }
          titleCompact
        >
          <ConfiguracionDomicilio />
        </PageShell>
      )}
    </RequiereSesion>
  );
}