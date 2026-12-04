import { destinoSeguro } from "@/lib/rutas-protegidas";
import {
  ROL_ADMINISTRADOR,
  ROL_CLIENTE,
  ROL_MESERO,
  ROL_REPARTIDOR,
  rutaInicioPorRol,
  type RolPerfil,
} from "@/lib/roles";

const PREFIJOS_CLIENTE = ["/menu", "/login"];
const PREFIJOS_MESERO = ["/mostrador", "/pedidos", "/domicilio"];

const PREFIJOS_ADMIN = [
  "/",
  "/catalogos",
  "/inventario",
  "/combos",
  "/recetas",
  "/pedidos",
  "/mostrador",
  "/domicilio",
];

const RUTAS_BLOQUEADAS_ADMIN = ["/ventas", "/menu"];
const RUTAS_BLOQUEADAS_MESERO = ["/pedidos/configuracion"];

function coincidePrefijo(pathname: string, prefijo: string): boolean {
  if (prefijo === "/") {
    return pathname === "/";
  }
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

export function rutaPermitidaParaRol(rol: RolPerfil, pathname: string): boolean {
  if (pathname === "/login") {
    return true;
  }

  if (rol === ROL_CLIENTE) {
    return PREFIJOS_CLIENTE.some((p) => coincidePrefijo(pathname, p));
  }

  if (rol === ROL_REPARTIDOR) {
    return pathname === "/login";
  }

  if (rol === ROL_MESERO) {
    if (RUTAS_BLOQUEADAS_MESERO.some((p) => coincidePrefijo(pathname, p))) {
      return false;
    }
    return PREFIJOS_MESERO.some((p) => coincidePrefijo(pathname, p));
  }

  if (rol === ROL_ADMINISTRADOR) {
    if (RUTAS_BLOQUEADAS_ADMIN.some((p) => coincidePrefijo(pathname, p))) {
      return false;
    }
    return PREFIJOS_ADMIN.some((p) => coincidePrefijo(pathname, p));
  }

  return false;
}

export function destinoSeguroParaRol(
  next: string | null | undefined,
  rol: RolPerfil,
): string {
  const seguro = destinoSeguro(next);
  if (seguro && rutaPermitidaParaRol(rol, seguro)) {
    return seguro;
  }
  return rutaInicioPorRol(rol);
}

export function debeRedirigirDesdeInicio(
  rol: RolPerfil,
  pathname: string,
): boolean {
  if (pathname !== "/") {
    return false;
  }
  return rol === ROL_MESERO || rol === ROL_CLIENTE;
}