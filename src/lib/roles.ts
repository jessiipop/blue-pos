import { urlBaseDelivery } from "@/lib/plataforma";
import type { SupabaseClient } from "@supabase/supabase-js";

export const ROL_CLIENTE = "cliente" as const;
export const ROL_MESERO = "mesero" as const;
export const ROL_ADMINISTRADOR = "administrador" as const;
export const ROL_REPARTIDOR = "repartidor" as const;

export const ROLES_PERFIL = [
  ROL_CLIENTE,
  ROL_MESERO,
  ROL_ADMINISTRADOR,
  ROL_REPARTIDOR,
] as const;

export type RolPerfil = (typeof ROLES_PERFIL)[number];

export function esRolPerfil(valor: string): valor is RolPerfil {
  return (ROLES_PERFIL as readonly string[]).includes(valor);
}

export function rutaInicioPorRol(rol: RolPerfil): string {
  if (rol === ROL_MESERO) {
    return "/mostrador";
  }
  if (rol === ROL_ADMINISTRADOR) {
    return "/";
  }
  if (rol === ROL_REPARTIDOR) {
    return urlBaseDelivery();
  }
  return "/menu";
}

export async function obtenerRolPerfil(
  supabase: SupabaseClient,
  userId: string,
): Promise<RolPerfil> {
  const { data: rolRpc, error: rpcError } = await supabase.rpc("rol_actual");
  if (
    !rpcError &&
    typeof rolRpc === "string" &&
    esRolPerfil(rolRpc)
  ) {
    return rolRpc;
  }

  const { data, error } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data?.rol || !esRolPerfil(data.rol)) {
    return ROL_CLIENTE;
  }
  return data.rol;
}

export function etiquetaRol(rol: RolPerfil): string {
  if (rol === ROL_ADMINISTRADOR) {
    return "Administrador";
  }
  if (rol === ROL_MESERO) {
    return "Mesero";
  }
  if (rol === ROL_REPARTIDOR) {
    return "Repartidor";
  }
  return "Cliente";
}