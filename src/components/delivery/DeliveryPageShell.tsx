"use client";

import { DeliveryBarraInferior } from "@/components/delivery/DeliveryBarraInferior";
import { NavDelivery } from "@/components/delivery/NavDelivery";
import type { ReactNode } from "react";

type Props = {
  title: ReactNode;
  children: ReactNode;
};

export function DeliveryPageShell({ title, children }: Props) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="rayas text-crema">
        <div className="mx-auto max-w-[1240px] px-4 pb-6 pt-4 sm:px-6 sm:pb-8 sm:pt-6">
          <NavDelivery />
          <div className="mt-6 sm:mt-8">
            <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-lima md:text-[12px]">
              Reparto
            </p>
            <h1 className="mt-2 font-serif text-[32px] leading-[.92] tracking-[-0.03em] text-crema sm:mt-3 sm:text-[44px] md:text-[56px]">
              {title}
            </h1>
          </div>
        </div>
        <div className="onda bg-crema" aria-hidden />
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-8 sm:pb-10">
        {children}
      </main>
      <DeliveryBarraInferior />
    </div>
  );
}