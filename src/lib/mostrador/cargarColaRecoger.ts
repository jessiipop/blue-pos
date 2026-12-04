import { enriquecerVentas } from "@/lib/domicilio/cargarPedidosTablero";
import type { PedidoDomicilioFila } from "@/lib/domicilio/tipos";
import type { SupabaseClient } from "@supabase/supabase-js";

type FilaRpc = Record<string, unknown>;

export async function cargarColaRecogerMostrador(
  supabase: SupabaseClient,
): Promise<{ data: PedidoDomicilioFila[]; error: string | null }> {
  const { data, error } = await supabase
    .from("pedidos_domicilio")
    .select("*")
    .eq("estado", "en_camino")
    .eq("tipo_entrega", "recoger")
    .order("en_camino_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  if (error) {
    return { data: [], error: error.message };
  }

  const filas = await enriquecerVentas(supabase, (data ?? []) as FilaRpc[]);
  return { data: filas, error: null };
}

export function esPedidoColaRecoger(
  fila: Pick<PedidoDomicilioFila, "estado" | "tipo_entrega">,
): boolean {
  return fila.estado === "en_camino" && fila.tipo_entrega === "recoger";
}