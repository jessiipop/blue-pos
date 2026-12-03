"use client";

import { PageShell } from "@/components/hoja-lenta/PageShell";
import { btnPrincipal, tarjetaClara } from "@/components/hoja-lenta/classes";
import { usePerfilRol } from "@/context/PerfilRolContext";
import { EstadoConexion } from "@/components/EstadoConexion";
import { modulos, type Modulo } from "@/lib/modulos";
import {
  ROL_ADMINISTRADOR,
  ROL_MESERO,
  type RolPerfil,
} from "@/lib/roles";
import Link from "next/link";
import { Suspense } from "react";

function etiquetaModulo(modulo: Modulo) {
  if (modulo.nombre === "Inventario") return "Abrir entradas";
  if (modulo.nombre === "Catálogos") return "Abrir catálogos";
  if (modulo.nombre === "Pedidos") return "Abrir POS";
  if (modulo.nombre === "Domicilio") return "Abrir domicilio";
  if (modulo.nombre === "Recetas") return "Abrir recetas";
  return "Abrir módulo";
}

function modulosVisibles(rol: RolPerfil) {
  if (rol !== ROL_MESERO && rol !== ROL_ADMINISTRADOR) return [];
  return modulos.filter((m) => {
    if (m.domicilioPersonal) return rol === ROL_MESERO || rol === ROL_ADMINISTRADOR;
    if (m.soloMesero) return rol === ROL_MESERO;
    return rol === ROL_ADMINISTRADOR;
  });
}

export function HomeContenido() {
  const { rol, cargando } = usePerfilRol();

  if (cargando || !rol) {
    return (
      <p role="status" className="mx-auto max-w-[1240px] px-6 py-12 text-[15px] text-salvia">
        Cargando inicio…
      </p>
    );
  }

  const lista = modulosVisibles(rol);
  const eyebrow = rol === ROL_MESERO ? "Mesero" : "Administración";
  const titulo =
    rol === ROL_MESERO ? (
      <>
        Tu <i className="text-lima not-italic">turno</i>
      </>
    ) : (
      <>
        La <i className="text-lima not-italic">casa</i>
      </>
    );

  return (
    <PageShell eyebrow={eyebrow} title={titulo} titleCompact>
      {rol === ROL_ADMINISTRADOR ? (
        <Suspense fallback={null}>
          <EstadoConexion />
        </Suspense>
      ) : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {lista.map((m) => (
          <li key={m.ruta ?? m.nombre}>
            <Link
              href={m.ruta ?? "/"}
              className={`${tarjetaClara} block hover:bg-hover`}
            >
              <p className="font-serif text-[22px] text-bosque">{m.nombre}</p>
              <p className="text-[13px] text-salvia">{m.resumen}</p>
              <span className={`${btnPrincipal} mt-2 inline-flex`}>
                {etiquetaModulo(m)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}