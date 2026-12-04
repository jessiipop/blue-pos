"use client";

import { NavTienda } from "@/components/tienda/NavTienda";
import { TiendaBarraInferior } from "@/components/tienda/TiendaBarraInferior";
import { TiendaResumenCarritoFijo } from "@/components/tienda/TiendaResumenCarritoFijo";
import type { ReactNode } from "react";

type Props = {
  eyebrow?: string;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  /** En móvil no reservamos espacio extra para acciones duplicadas en la barra inferior. */
  ocultarAccionesEnMovil?: boolean;
};

export function TiendaPageShell({
  eyebrow = "Tienda",
  title,
  children,
  actions,
  ocultarAccionesEnMovil = true,
}: Props) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="rayas text-crema">
        <div className="mx-auto max-w-[1240px] px-4 pb-6 pt-4 sm:px-6 sm:pb-8 sm:pt-6">
          <NavTienda />
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 sm:mt-10 sm:gap-6">
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-lima md:text-[12px]">
                  {eyebrow}
                </p>
              ) : null}
              <h1 className="mt-2 font-serif text-[40px] leading-[.92] tracking-[-0.03em] text-crema sm:mt-3 sm:text-[56px] md:text-[72px] lg:text-[88px]">
                {title}
              </h1>
            </div>
            {actions ? (
              <div
                className={
                  ocultarAccionesEnMovil ? "hidden w-full sm:block sm:w-auto" : undefined
                }
              >
                {actions}
              </div>
            ) : null}
          </div>
        </div>
        <div className="onda bg-crema" aria-hidden />
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-8 md:pb-10">
        {children}
      </main>
      <TiendaResumenCarritoFijo />
      <TiendaBarraInferior />
    </div>
  );
}