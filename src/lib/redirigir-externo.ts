const CLAVE_ULTIMA = "hl-ultima-redireccion-externa";

/** Evita rebotes rápidos entre hosts (tienda ↔ delivery). */
export function redirigirExterno(url: string): boolean {
  if (typeof window === "undefined") return false;

  let destino: URL;
  try {
    destino = new URL(url);
  } catch {
    return false;
  }

  if (destino.host === window.location.host) {
    return false;
  }

  // Login central y handoff de sesión no deben bloquearse por anti-rebote.
  const esAuthCritico =
    destino.pathname === "/login" ||
    destino.pathname === "/auth/continuar" ||
    destino.pathname.endsWith("/auth/continuar");
  if (!esAuthCritico) {
    const ahora = Date.now();
    const ultima = Number(sessionStorage.getItem(CLAVE_ULTIMA) ?? "0");
    if (ultima > 0 && ahora - ultima < 2500) {
      return false;
    }
    sessionStorage.setItem(CLAVE_ULTIMA, String(ahora));
  }
  window.location.href = destino.toString();
  return true;
}