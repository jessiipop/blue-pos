"use client";

import { NavHojaLenta } from "@/components/hoja-lenta/NavHojaLenta";
import type { ReactNode } from "react";

type Layout = "editorial" | "compact";

type Props = {
  eyebrow?: string;
  title: ReactNode;
  stats?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** @deprecated Usa layout="compact" */
  titleCompact?: boolean;
  layout?: Layout;
  mainClassName?: string;
};

export function PageShell({
  eyebrow = "",
  title,
  stats,
  actions,
  children,
  titleCompact = false,
  layout = "editorial",
  mainClassName = "",
}: Props) {
  const compact = layout === "compact" || titleCompact;

  const titleClassEditorial = compact
    ? "font-serif text-[44px] leading-none text-crema"
    : "font-serif text-[64px] leading-[.88] tracking-[-0.03em] text-crema md:text-[120px]";

  const shellClass =
    layout === "compact"
      ? "flex h-dvh max-h-dvh w-full flex-col overflow-hidden"
      : "";

  const headerInner = compact ? (
    <div className="flex w-full flex-col gap-4 px-6 pb-5 pt-4">
      <NavHojaLenta />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={titleClassEditorial}>{title}</h1>
        {stats || actions ? (
          <div className="flex flex-wrap items-center gap-4">
            {stats}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  ) : (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-12 px-6 pb-10 pt-6">
      <NavHojaLenta />
      <div className="flex flex-wrap items-end justify-between gap-8">
        <div>
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-lima md:text-[12px]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className={`${titleClassEditorial} ${eyebrow ? "mt-2" : ""}`}>{title}</h1>
        </div>
        {stats || actions ? (
          <div className="flex flex-wrap items-end gap-7">
            {stats}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );

  const mainClass = compact
    ? `flex w-full min-h-0 flex-1 flex-col px-6 pb-6 pt-5 ${mainClassName}`
    : `mx-auto flex max-w-[1240px] flex-col gap-7 px-6 pb-18 pt-8 ${mainClassName}`;

  return (
    <div className={shellClass}>
      <header
        className={`rayas shrink-0 text-crema ${
          layout === "compact" ? "lg:max-h-[170px] lg:overflow-hidden" : ""
        }`}
      >
        {headerInner}
      </header>
      <div className="onda shrink-0" aria-hidden />
      <main className={mainClass}>{children}</main>
    </div>
  );
}