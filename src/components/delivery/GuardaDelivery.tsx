"use client";

import { obtenerRolPerfil, ROL_CLIENTE, ROL_REPARTIDOR } from "@/lib/roles";
import {
  destinoSeguroParaPlataforma,
  urlBasePos,
  urlBaseTienda,
  urlLoginCentral,
} from "@/lib/plataforma";
import { redirigirExternoConSesion } from "@/lib/auth-handoff";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { btnContorno } from "@/components/hoja-lenta/classes";

const RUTAS_PUBLICAS = new Set(["/login", "/auth/continuar"]);

function requiereSesion(pathname: string): boolean {
  if (pathname === "/auth/continuar") return false;
  return !RUTAS_PUBLICAS.has(pathname);
}

type Props = { children: ReactNode };

export function GuardaDelivery({ children }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = getSupabaseBrowser();
  const next = destinoSeguroParaPlataforma(
    searchParams.get("next"),
    "delivery",
  );
  const enLogin = pathname === "/login";

  const [session, setSession] = useState<Session | null | undefined>(
    supabase ? undefined : null,
  );
  const [verificacionRol, setVerificacionRol] = useState<{
    userId: string;
    ok: boolean;
  } | null>(null);
  const [errorRol, setErrorRol] = useState<string | null>(null);

  const rolOk =
    session === undefined
      ? undefined
      : !session
        ? true
        : verificacionRol?.userId === session.user.id
          ? verificacionRol.ok
          : undefined;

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
    if (!supabase || session === undefined || !session) return;

    const userId = session.user.id;
    let activo = true;
    setErrorRol(null);
    const email = session.user.email ?? "esta cuenta";

    void obtenerRolPerfil(supabase, userId).then(async (rol) => {
      if (!activo) return;
      if (rol !== ROL_REPARTIDOR) {
        if (enLogin) {
          await supabase.auth.signOut();
          setSession(null);
          setVerificacionRol(null);
          setErrorRol(
            rol === ROL_CLIENTE
              ? `Cerramos la sesión de ${email} (cliente). Entra con repartidor@test.com.`
              : `Cerramos la sesión de ${email}. Solo repartidores usan delivery.`,
          );
          return;
        }
        if (rol === ROL_CLIENTE) {
          void redirigirExternoConSesion(supabase, urlBaseTienda()).then(
            (ok) => {
              if (!ok) {
                setErrorRol(
                  `Sesión de cliente (${email}). Usa repartidor@test.com o cierra sesión.`,
                );
              }
            },
          );
        } else {
          void redirigirExternoConSesion(supabase, urlBasePos()).then((ok) => {
            if (!ok) {
              setErrorRol(
                `Sesión de personal (${email}). Solo repartidores aquí.`,
              );
            }
          });
        }
        return;
      }
      setErrorRol(null);
      setVerificacionRol({ userId, ok: true });
    });
    return () => {
      activo = false;
    };
  }, [enLogin, session, supabase]);

  async function cerrarSesion() {
    if (!supabase) return;
    setErrorRol(null);
    setVerificacionRol(null);
    await supabase.auth.signOut();
    setSession(null);
    if (!enLogin) {
      void redirigirExternoConSesion(
        supabase,
        urlLoginCentral({ origen: "delivery" }),
      );
    }
  }

  useEffect(() => {
    if (session === undefined || rolOk === false) return;

    if (session && enLogin) {
      router.replace(next ?? "/");
      return;
    }

    if (!session && requiereSesion(pathname) && !enLogin) {
      if (!supabase) return;
      void redirigirExternoConSesion(
        supabase,
        urlLoginCentral({ nextPath: pathname, origen: "delivery" }),
      );
    }
  }, [enLogin, next, pathname, router, rolOk, session]);

  const esperando =
    session === undefined ||
    (session ? rolOk !== true && !errorRol : false) ||
    (!session && requiereSesion(pathname) && !enLogin);

  return (
    <>
      {errorRol ? (
        <main className="mx-auto max-w-[1240px] flex-1 space-y-4 px-6 py-12">
          <p role="alert" className="text-[15px] text-naranja-texto">
            {errorRol}
          </p>
          {session ? (
            <button
              type="button"
              className={`${btnContorno} min-h-[44px] px-4 text-[14px]`}
              onClick={() => void cerrarSesion()}
            >
              Cerrar sesión
            </button>
          ) : enLogin ? (
            <p className="text-[14px] text-salvia">
              Ya puedes iniciar sesión con{" "}
              <strong className="font-semibold text-tinta">repartidor@test.com</strong>
              .
            </p>
          ) : (
            <a
              href={urlLoginCentral({ nextPath: pathname, origen: "delivery" })}
              className={`${btnContorno} inline-flex min-h-[44px] items-center px-4 text-[14px]`}
            >
              Ir a login
            </a>
          )}
        </main>
      ) : null}
      {esperando ? (
        <main className="mx-auto max-w-[1240px] flex-1 px-6 py-12">
          <p role="status" className="text-[15px] text-salvia">
            Revisando sesión…
          </p>
        </main>
      ) : null}
      <div
        className={
          esperando || (errorRol && !enLogin) ? "hidden" : "contents"
        }
      >
        {children}
      </div>
    </>
  );
}