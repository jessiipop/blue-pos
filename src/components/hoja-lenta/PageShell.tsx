"use client";

import { NavHojaLenta } from "@/components/hoja-lenta/NavHojaLenta";
import type { ReactNode } from "react";

type Props = {
  eyebrow: string;
  title: ReactNode;
  stats?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  titleCompact?: boolean;
  mainClassName?: string;
};

export function PageShell({
  eyebrow,
  title,
  stats,
  actions,
  children,
  titleCompact = false,
  mainClassName = "",
}: Props) {
  const titleClass = titleCompact
    ? "font-serif text-[64px] leading-[.88] tracking-[-0.03em] md:text-[80px]"
    : "font-serif text-[64px] leading-[.88] tracking-[-0.03em] md:text-[120px]";

  return (
    <>
      <header className="rayas text-crema">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-12 px-6 pb-10 pt-6">
          <NavHojaLenta />
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-lima md:text-[12px]">
                {eyebrow}
              </p>
              <h1 className={`${titleClass} mt-2 text-crema`}>{title}</h1>
            </div>
            {stats || actions ? (
              <div className="flex flex-wrap items-end gap-7">
                {stats}
                {actions}
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <div className="onda" aria-hidden />
      <main
        className={`mx-auto flex max-w-[1240px] flex-col gap-7 px-6 pb-18 pt-8 ${mainClassName}`}
      >
        {children}
      </main>
    </>
  );
}