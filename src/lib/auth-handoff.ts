import { redirigirExterno } from "@/lib/redirigir-externo";
import type { Session, SupabaseClient } from "@supabase/supabase-js";

/** Pasa la sesión de Supabase a otro host (tienda / delivery) vía hash en el cliente. */
export function urlHandoffSesion(destinoAbsoluto: string, session: Session): string {
  const final = new URL(destinoAbsoluto);
  const base = `${final.protocol}//${final.host}`;
  const pathNext = `${final.pathname}${final.search}` || "/";

  const u = new URL("/auth/continuar", base);
  u.searchParams.set("next", pathNext);

  const hash = new URLSearchParams({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  u.hash = hash.toString();
  return u.toString();
}

/** Salto a otro host con sesión (tienda / delivery / POS). */
export async function redirigirExternoConSesion(
  supabase: SupabaseClient,
  destinoAbsoluto: string,
): Promise<boolean> {
  if (destinoRequiereHandoff(destinoAbsoluto)) {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      window.location.href = urlHandoffSesion(destinoAbsoluto, data.session);
      return true;
    }
  }
  return redirigirExterno(destinoAbsoluto);
}

export function destinoRequiereHandoff(destino: string): boolean {
  if (typeof window === "undefined") return false;
  if (!destino.startsWith("http://") && !destino.startsWith("https://")) {
    return false;
  }
  try {
    return new URL(destino).host !== window.location.host;
  } catch {
    return false;
  }
}