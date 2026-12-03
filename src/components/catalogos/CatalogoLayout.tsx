"use client";

import { PageShell } from "@/components/hoja-lenta/PageShell";
import { bannerError, bannerOk, btnContorno } from "@/components/hoja-lenta/classes";
import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  eyebrow?: string;
  tituloPagina: ReactNode;
  error: string | null;
  mensaje: string | null;
  children: ReactNode;
  actions?: ReactNode;
};

export function CatalogoLayout({
  eyebrow = "Catálogo",
  tituloPagina,
  error,
  mensaje,
  children,
  actions,
}: Props) {
  return (
    <PageShell
      eyebrow={eyebrow}
      title={tituloPagina}
      titleCompact
      actions={
        actions ?? (
          <Link href="/catalogos" className={btnContorno}>
            Todos los catálogos
          </Link>
        )
      }
    >
      {error ? (
        <p role="alert" className={bannerError}>
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p role="status" className={bannerOk}>
          {mensaje}
        </p>
      ) : null}
      {children}
    </PageShell>
  );
}

export const inputClassName =
  "h-[46px] w-full min-w-0 px-4 rounded-full border border-borde bg-crema text-[15px] text-tinta";