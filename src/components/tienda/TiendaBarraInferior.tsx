"use client";

import { useCarritoTienda } from "@/context/CarritoTiendaContext";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

function itemClass(activo: boolean) {
  const base =
    "flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-semibold";
  return activo
    ? `${base} bg-lima text-bosque`
    : `${base} text-salvia`;
}

export function TiendaBarraInferior() {
  const pathname = usePathname();
  const { totalArticulos } = useCarritoTienda();
  const supabase = getSupabaseBrowser();
  const [session, setSession] = useState<Session | null>(null);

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

  const enLogin = pathname === "/login";

  if (enLogin) return null;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-white px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      aria-label="Navegación principal"
    >
      <div className="mx-auto flex max-w-lg items-stretch gap-1">
        <Link href="/" className={itemClass(pathname === "/")} aria-current={pathname === "/" ? "page" : undefined}>
          Menú
        </Link>
        <Link
          href="/carrito"
          className={itemClass(pathname === "/carrito" || pathname === "/checkout")}
          aria-current={pathname === "/carrito" ? "page" : undefined}
        >
          Carrito{totalArticulos > 0 ? ` (${totalArticulos})` : ""}
        </Link>
        {session ? (
          <Link
            href="/mis-pedidos"
            className={itemClass(pathname === "/mis-pedidos" || pathname.startsWith("/pagar/"))}
            aria-current={pathname === "/mis-pedidos" ? "page" : undefined}
          >
            Pedidos
          </Link>
        ) : (
          <Link href="/login" className={itemClass(false)}>
            Entrar
          </Link>
        )}
      </div>
    </nav>
  );
}