"use client";

import { destinoSeguro } from "@/lib/rutas-protegidas";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function AuthContinuarSesion() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = getSupabaseBrowser();
  const [mensaje, setMensaje] = useState("Preparando tu sesión…");

  useEffect(() => {
    if (!supabase) {
      setMensaje("Faltan variables de Supabase.");
      return;
    }

    const next = destinoSeguro(searchParams.get("next")) ?? "/";
    const hash = new URLSearchParams(
      window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : "",
    );
    const accessToken = hash.get("access_token");
    const refreshToken = hash.get("refresh_token");

    if (!accessToken || !refreshToken) {
      setMensaje("No llegó la sesión. Vuelve a entrar en localhost:3000/login.");
      return;
    }

    let activo = true;
    void supabase.auth
      .setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })
      .then(({ error }) => {
        if (!activo) return;
        if (error) {
          setMensaje(error.message);
          return;
        }
        const pathSinHash = `${window.location.pathname}${window.location.search}`;
        window.history.replaceState(null, "", pathSinHash);
        router.replace(next);
        router.refresh();
      });

    return () => {
      activo = false;
    };
  }, [router, searchParams, supabase]);

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <p role="status" className="text-[15px] text-salvia">
        {mensaje}
      </p>
    </main>
  );
}