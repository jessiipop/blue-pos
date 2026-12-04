import type { ConfigDomicilio } from "@/lib/domicilio/tipos";
import { HORARIO_TIENDA_PREDETERMINADO } from "@/lib/domicilio/tipos";
import type { SupabaseClient } from "@supabase/supabase-js";

const SELECT_COMPLETO =
  "recibiendo_pedidos, horario_tienda_texto, costo_envio, pedido_minimo, tiempo_base_min, codigos_postales";

const SELECT_SIN_HORARIO =
  "recibiendo_pedidos, costo_envio, pedido_minimo, tiempo_base_min, codigos_postales";

const SELECT_SOLO_RECIBIENDO = "recibiendo_pedidos";

function esErrorColumnaHorario(message: string | undefined): boolean {
  return Boolean(message?.includes("horario_tienda_texto"));
}

function filaAConfig(data: Record<string, unknown>): ConfigDomicilio {
  const horarioRaw = data.horario_tienda_texto;
  return {
    recibiendo_pedidos: Boolean(data.recibiendo_pedidos),
    horario_tienda_texto:
      typeof horarioRaw === "string" && horarioRaw.trim()
        ? horarioRaw.trim()
        : HORARIO_TIENDA_PREDETERMINADO,
    costo_envio:
      data.costo_envio == null ? null : Number(data.costo_envio),
    pedido_minimo:
      data.pedido_minimo == null ? null : Number(data.pedido_minimo),
    tiempo_base_min: Number(data.tiempo_base_min ?? 30),
    codigos_postales: Array.isArray(data.codigos_postales)
      ? (data.codigos_postales as string[])
      : [],
  };
}

export async function cargarConfigDomicilio(
  supabase: SupabaseClient,
): Promise<{ config: ConfigDomicilio | null; error: Error | null }> {
  const completo = await supabase
    .from("config_domicilio")
    .select(SELECT_COMPLETO)
    .eq("id", 1)
    .maybeSingle();

  let data: Record<string, unknown> | null =
    completo.data as Record<string, unknown> | null;
  let error = completo.error;

  if (error && esErrorColumnaHorario(error.message)) {
    const fallback = await supabase
      .from("config_domicilio")
      .select(SELECT_SIN_HORARIO)
      .eq("id", 1)
      .maybeSingle();
    data = fallback.data as Record<string, unknown> | null;
    error = fallback.error;
  }

  if (error) {
    const mini = await supabase
      .from("config_domicilio")
      .select(SELECT_SOLO_RECIBIENDO)
      .eq("id", 1)
      .maybeSingle();
    if (mini.data) {
      return {
        config: filaAConfig(mini.data as Record<string, unknown>),
        error: null,
      };
    }
    return { config: null, error: new Error(error.message) };
  }

  if (!data) {
    return { config: null, error: new Error("No se encontró config_domicilio.") };
  }

  return { config: filaAConfig(data), error: null };
}