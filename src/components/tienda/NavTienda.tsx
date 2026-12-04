"use client";

import { btnContornoOscuro } from "@/components/hoja-lenta/classes";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

function linkClass(activo: boolean): string {
  const base = "shrink-0 px-4 py-3 rounded-full text-[14px] font-medium";
  return activo
    ? `${base} bg-lima font-semibold text-bosque`
    : `${base} text-crema hover:bg-crema/10`;
}

export function NavTienda() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = getSupabaseBrowser();
  const [session, setSession] = useState<Session | null>(null);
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
    router.replace("/");
  }

  return (
    <nav
      className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
      aria-label="Tienda"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-4">
        <Link
          href="/"
          className="font-serif text-[26px] leading-none text-crema md:text-[32px]"
        >
          hoja <i className="text-lima not-italic">lenta</i>
        </Link>
        <div className="hidden flex-wrap gap-1 md:flex">
          <Link href="/" className={linkClass(pathname === "/")}>
            Menú
          </Link>
          {session ? (
            <Link
              href="/mis-pedidos"
              className={linkClass(pathname === "/mis-pedidos")}
            >
              Mis pedidos
            </Link>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {session ? (
          <>
            <span className="max-w-[200px] truncate text-[13px] text-salvia-oscuro">
              {session.user.email}
            </span>
            <button
              type="button"
              className={`${btnContornoOscuro} min-h-[44px] text-[14px]`}
              disabled={cerrando}
              onClick={() => void cerrarSesion()}
            >
              {cerrando ? "Saliendo…" : "Salir"}
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className={`${btnContornoOscuro} min-h-[44px] text-[14px]`}
          >
            Entrar
          </Link>
        )}
      </div>
    </nav>
  );
}