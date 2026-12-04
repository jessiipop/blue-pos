"use client";

import { usePerfilRol } from "@/context/PerfilRolContext";
import {
  etiquetaRol,
  ROL_ADMINISTRADOR,
  ROL_CLIENTE,
  ROL_MESERO,
  rutaInicioPorRol,
} from "@/lib/roles";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { btnContornoOscuro } from "./classes";

function linkActivo(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/mostrador") return pathname.startsWith("/mostrador");
  if (href === "/pedidos") return pathname.startsWith("/pedidos");
  if (href === "/catalogos/productos") {
    return pathname === href || pathname.startsWith(`${href}/`);
  }
  return pathname.startsWith(`${href}/`);
}

function linkClass(activo: boolean) {
  const base = "shrink-0 px-4 py-3 rounded-full text-[14px]";
  return activo
    ? `${base} bg-lima font-semibold text-bosque`
    : `${base} font-medium text-crema hover:bg-crema/10`;
}

export function NavHojaLenta() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = getSupabaseBrowser();
  const { rol } = usePerfilRol();
  const [session, setSession] = useState<Session | null | undefined>(
    supabase ? undefined : null,
  );
  const [cerrando, setCerrando] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let activo = true;
    void supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (activo) setSession(s);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function cerrarSesion() {
    if (!supabase) return;
    setCerrando(true);
    await supabase.auth.signOut();
    setCerrando(false);
    router.replace("/login");
  }

  if (!supabase || !session || !rol) return null;

  const inicio = rutaInicioPorRol(rol);
  const inicial =
    session.user.email?.[0]?.toUpperCase() ?? session.user.id[0]?.toUpperCase() ?? "?";

  const links: { href: string; label: string }[] =
    rol === ROL_CLIENTE
      ? [{ href: "/menu", label: "Menú" }]
      : rol === ROL_MESERO
        ? [
            { href: "/mostrador", label: "Mostrador" },
            { href: "/pedidos", label: "Pedidos" },
          ]
        : rol === ROL_ADMINISTRADOR
          ? [
              { href: "/catalogos/productos", label: "Productos" },
              { href: "/pedidos", label: "Pedidos" },
              { href: "/mostrador", label: "Mostrador" },
              { href: "/combos", label: "Combos" },
              { href: "/recetas", label: "Recetas" },
              { href: "/inventario", label: "Inventario" },
            ]
          : [];

  return (
    <nav
      className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
      aria-label="Principal"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-4">
        <Link
          href={inicio}
          className="font-serif text-[30px] leading-none border-l-2 border-lima pl-3 text-crema"
        >
          hoja <i className="text-lima not-italic">lenta</i>
        </Link>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 overflow-x-auto pb-0.5">
          {links.map((l) => {
            const activo = linkActivo(pathname, l.href);
            return (
            <Link
              key={l.href}
              href={l.href}
              className={linkClass(activo)}
              aria-current={activo ? "page" : undefined}
            >
              {l.label}
            </Link>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-crema/35 px-3 py-1.5 text-crema">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-crema font-serif text-lg italic text-bosque"
            aria-hidden
          >
            {inicial}
          </span>
          <span className="max-w-[10rem] truncate text-[13px]">
            <span className="block font-semibold">{etiquetaRol(rol)}</span>
            <span className="text-salvia-oscuro">{session.user.email ?? "—"}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => void cerrarSesion()}
          disabled={cerrando}
          className={`${btnContornoOscuro} !min-h-[44px] !px-4 !text-[14px]`}
        >
          {cerrando ? "…" : "Salir"}
        </button>
      </div>
    </nav>
  );
}