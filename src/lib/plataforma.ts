export type Plataforma = "tienda" | "pos" | "delivery";

export const HEADER_PLATAFORMA = "x-plataforma";

const RUTAS_SERVIDAS_EN_TIENDA = new Set([
  "/",
  "/carrito",
  "/checkout",
  "/mis-pedidos",
  "/login",
  "/auth/continuar",
]);

const RUTAS_SERVIDAS_EN_DELIVERY = new Set(["/", "/login", "/auth/continuar"]);

function coincideRutaDinamica(pathname: string, prefijo: string): boolean {
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

/** Rutas que el host tienda atiende (rewrite a /t/*). */
export function rutaServidaEnHostTienda(pathname: string): boolean {
  if (RUTAS_SERVIDAS_EN_TIENDA.has(pathname)) return true;
  if (coincideRutaDinamica(pathname, "/pagar")) return true;
  return false;
}

/** Rutas que el host delivery atiende (rewrite a /d/*). */
export function rutaServidaEnHostDelivery(pathname: string): boolean {
  if (RUTAS_SERVIDAS_EN_DELIVERY.has(pathname)) return true;
  if (coincideRutaDinamica(pathname, "/entrega")) return true;
  return false;
}

/** Rutas que solo existen en tienda y deben redirigirse desde el host POS. */
export function rutaExclusivaTienda(pathname: string): boolean {
  if (pathname === "/carrito" || pathname === "/checkout" || pathname === "/mis-pedidos") {
    return true;
  }
  if (coincideRutaDinamica(pathname, "/pagar")) return true;
  return false;
}

/** Rutas que solo existen en delivery y deben redirigirse desde el host POS. */
export function rutaExclusivaDelivery(pathname: string): boolean {
  return coincideRutaDinamica(pathname, "/entrega");
}

const PREFIJOS_SOLO_POS = [
  "/catalogos",
  "/inventario",
  "/combos",
  "/recetas",
  "/pedidos",
  "/mostrador",
  "/domicilio",
  "/ventas",
  "/pagos",
  "/reportes",
  "/cancelaciones",
  "/menu",
] as const;

/** Rutas de back-office: bloqueadas en host tienda. */
export function rutaBloqueadaEnTienda(pathname: string): boolean {
  if (pathname === "/") return false;
  return PREFIJOS_SOLO_POS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Rutas de back-office y tienda: bloqueadas en host delivery. */
export function rutaBloqueadaEnDelivery(pathname: string): boolean {
  if (pathname === "/") return false;
  if (rutaExclusivaTienda(pathname)) return true;
  return PREFIJOS_SOLO_POS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Mapeo URL pública tienda → segmento interno bajo /t */
export function rutaInternaTienda(pathname: string): string {
  if (pathname === "/") return "/t";
  if (pathname === "/login") return "/t/login";
  if (pathname === "/auth/continuar") return "/t/auth/continuar";
  if (pathname === "/carrito") return "/t/carrito";
  if (pathname === "/checkout") return "/t/checkout";
  if (pathname === "/mis-pedidos") return "/t/mis-pedidos";
  if (pathname.startsWith("/pagar/")) {
    return `/t${pathname}`;
  }
  return `/t${pathname}`;
}

/** Mapeo URL pública delivery → segmento interno bajo /d */
export function rutaInternaDelivery(pathname: string): string {
  if (pathname === "/") return "/d";
  if (pathname === "/login") return "/d/login";
  if (pathname === "/auth/continuar") return "/d/auth/continuar";
  if (pathname.startsWith("/entrega/")) {
    return `/d${pathname}`;
  }
  return `/d${pathname}`;
}

export function normalizarHost(host: string | null): string {
  if (!host) return "";
  return host.split(":")[0]?.toLowerCase() ?? "";
}

export function hostTiendaConfigurado(): string {
  const raw =
    process.env.NEXT_PUBLIC_HOST_TIENDA?.trim() ||
    "tienda.localhost";
  return normalizarHost(raw.includes(":") ? raw.split(":")[0]! : raw);
}

export function hostDeliveryConfigurado(): string {
  const raw =
    process.env.NEXT_PUBLIC_HOST_DELIVERY?.trim() ||
    "delivery.localhost";
  return normalizarHost(raw.includes(":") ? raw.split(":")[0]! : raw);
}

export function hostPosConfigurado(): string {
  const raw =
    process.env.NEXT_PUBLIC_HOST_POS?.trim() ||
    "pos.localhost";
  return normalizarHost(raw.includes(":") ? raw.split(":")[0]! : raw);
}

export function plataformaDesdeHost(host: string | null): Plataforma {
  const h = normalizarHost(host);
  const tienda = hostTiendaConfigurado();
  const delivery = hostDeliveryConfigurado();
  const pos = hostPosConfigurado();

  if (h === tienda || h.startsWith(`${tienda}.`)) {
    return "tienda";
  }
  if (h === delivery || h.startsWith(`${delivery}.`)) {
    return "delivery";
  }
  if (h === pos || h.startsWith(`${pos}.`)) {
    return "pos";
  }

  // Desarrollo: localhost sin subdominio → POS (compatibilidad)
  if (h === "localhost" || h === "127.0.0.1") {
    return "pos";
  }

  return "pos";
}

export function urlBaseTienda(): string {
  const configured = process.env.NEXT_PUBLIC_HOST_TIENDA?.trim();
  if (configured) {
    const withProto = configured.startsWith("http")
      ? configured
      : `http://${configured}`;
    return withProto.replace(/\/$/, "");
  }
  return "http://tienda.localhost:3000";
}

export function urlBaseDelivery(): string {
  const configured = process.env.NEXT_PUBLIC_HOST_DELIVERY?.trim();
  if (configured) {
    const withProto = configured.startsWith("http")
      ? configured
      : `http://${configured}`;
    return withProto.replace(/\/$/, "");
  }
  return "http://delivery.localhost:3000";
}

export function urlBasePos(): string {
  const configured = process.env.NEXT_PUBLIC_HOST_POS?.trim();
  if (configured) {
    const withProto = configured.startsWith("http")
      ? configured
      : `http://${configured}`;
    return withProto.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

/** Login único en el host POS (p. ej. http://localhost:3000/login). */
export function urlLoginCentral(options?: {
  nextPath?: string | null;
  origen?: Exclude<Plataforma, "pos">;
}): string {
  const u = new URL("/login", urlBasePos());
  const next = options?.nextPath;
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    u.searchParams.set("next", next);
  }
  if (options?.origen) {
    u.searchParams.set("origen", options.origen);
  }
  return u.toString();
}

export function absolutoEnPlataforma(
  plataforma: Exclude<Plataforma, "pos">,
  ruta: string | null,
): string {
  const base =
    plataforma === "tienda"
      ? urlBaseTienda().replace(/\/$/, "")
      : urlBaseDelivery().replace(/\/$/, "");
  const seguro = destinoSeguroParaPlataforma(ruta, plataforma) ?? "/";
  return seguro === "/" ? base : `${base}${seguro}`;
}

export function destinoSeguroParaPlataforma(
  next: string | null | undefined,
  plataforma: Plataforma,
): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return null;
  }
  if (plataforma === "tienda" && !rutaServidaEnHostTienda(next)) {
    return null;
  }
  if (plataforma === "delivery" && !rutaServidaEnHostDelivery(next)) {
    return null;
  }
  if (plataforma === "pos" && (rutaExclusivaTienda(next) || rutaExclusivaDelivery(next))) {
    return null;
  }
  return next;
}