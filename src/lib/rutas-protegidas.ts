import { destinoSeguroParaPlataforma, type Plataforma } from "@/lib/plataforma";

/** Acepta solo rutas internas relativas (evita open redirect). */
export function destinoSeguro(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return null;
  }
  return next;
}

/** `next` válido para la plataforma actual (tienda vs POS). */
export function destinoSeguroPlataforma(
  next: string | null | undefined,
  plataforma: Plataforma,
): string | null {
  return destinoSeguroParaPlataforma(destinoSeguro(next), plataforma);
}