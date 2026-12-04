"use client";

import { getSupabaseBrowser } from "@/lib/supabase";
import {
  destinoSeguroParaPlataforma,
  urlBaseDelivery,
  urlBasePos,
  urlLoginCentral,
} from "@/lib/plataforma";
import { redirigirExternoConSesion } from "@/lib/auth-handoff";
import {
  obtenerRolPerfil,
  ROL_ADMINISTRADOR,
  ROL_MESERO,
  ROL_REPARTIDOR,
} from "@/lib/roles";
import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

const RUTAS_PUBLICAS = new Set(["/", "/carrito", "/login", "/auth/continuar"]);

function requiereSesion(pathname: string): boolean {
  if (pathname === "/auth/continuar") return false;
  if (pathname === "/checkout" || pathname === "/mis-pedidos") return true;
  if (pathname === "/login") return false;
  if (pathname.startsWith("/pagar/")) return true;
  return !RUTAS_PUBLICAS.has(pathname);
}

type Props = { children: ReactNode };

export function GuardaTienda({ children }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = getSupabaseBrowser();
  const next = destinoSeguroParaPlataforma(
    searchParams.get("next"),
    "tienda",
  );
  const enLogin = pathname === "/login";
  const redirigidoStaff = useRef(false);

  const [session, setSession] = useState<Session | null | undefined>(
    supabase ? undefined : null,
  );
  const [resolviendoLogin, setResolviendoLogin] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let activo = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (activo) setSession(data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, actual) => setSession(actual));
    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || session === undefined) return;

    if (session && enLogin) {
      setResolviendoLogin(true);
      let activo = true;
      void obtenerRolPerfil(supabase, session.user.id).then((rol) => {
        if (!activo) return;
        if (rol === ROL_REPARTIDOR) {
          void redirigirExternoConSesion(supabase, urlBaseDelivery());
          return;
        }
        if (rol === ROL_MESERO || rol === ROL_ADMINISTRADOR) {
          void redirigirExternoConSesion(supabase, urlBasePos());
          return;
        }
        setResolviendoLogin(false);
        router.replace(next ?? "/");
      });
      return () => {
        activo = false;
      };
    }

    if (session && !enLogin && !redirigidoStaff.current) {
      let activo = true;
      void obtenerRolPerfil(supabase, session.user.id).then((rol) => {
        if (!activo || redirigidoStaff.current) return;
        if (rol === ROL_REPARTIDOR) {
          redirigidoStaff.current = true;
          void redirigirExternoConSesion(supabase, urlBaseDelivery());
          return;
        }
        if (rol === ROL_MESERO || rol === ROL_ADMINISTRADOR) {
          redirigidoStaff.current = true;
          void redirigirExternoConSesion(supabase, urlBasePos());
        }
      });
      return () => {
        activo = false;
      };
    }

    if (!session && requiereSesion(pathname) && !enLogin) {
      void redirigirExternoConSesion(
        supabase,
        urlLoginCentral({ nextPath: pathname, origen: "tienda" }),
      );
    }
  }, [enLogin, next, pathname, router, session, supabase]);

  const esperando =
    session === undefined ||
    (session && enLogin && resolviendoLogin) ||
    (!session && requiereSesion(pathname) && !enLogin);

  return (
    <>
      {esperando ? (
        <main className="mx-auto max-w-[1240px] flex-1 px-6 py-12">
          <p role="status" className="text-[15px] text-salvia">
            Revisando sesión…
          </p>
        </main>
      ) : null}
      <div className={esperando ? "hidden" : "contents"}>{children}</div>
    </>
  );
}