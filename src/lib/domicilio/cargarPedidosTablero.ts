import type { PedidoDomicilioFila } from "@/lib/domicilio/tipos";
import type { SupabaseClient } from "@supabase/supabase-js";

type FilaRpc = Record<string, unknown>;

export function aFilaPedido(fila: FilaRpc): PedidoDomicilioFila {
  return {
    id: String(fila.id),
    venta_id: String(fila.venta_id),
    cliente_id: String(fila.cliente_id),
    estado: fila.estado as PedidoDomicilioFila["estado"],
    tipo_entrega: fila.tipo_entrega === "recoger" ? "recoger" : "envio",
    nombre_contacto: (fila.nombre_contacto as string | null) ?? null,
    telefono: (fila.telefono as string | null) ?? null,
    calle: (fila.calle as string | null) ?? null,
    numero: (fila.numero as string | null) ?? null,
    colonia: (fila.colonia as string | null) ?? null,
    cp: (fila.cp as string | null) ?? null,
    referencias: (fila.referencias as string | null) ?? null,
    notas: (fila.notas as string | null) ?? null,
    metodo_pago: (fila.metodo_pago as string | null) ?? null,
    pago_estado: String(fila.pago_estado ?? "pendiente"),
    paga_con: fila.paga_con == null ? null : Number(fila.paga_con),
    subtotal: fila.subtotal == null ? null : Number(fila.subtotal),
    costo_envio: fila.costo_envio == null ? null : Number(fila.costo_envio),
    total: fila.total == null ? null : Number(fila.total),
    tiempo_estimado_min:
      fila.tiempo_estimado_min == null ? null : Number(fila.tiempo_estimado_min),
    repartidor: (fila.repartidor as string | null) ?? null,
    codigo_entrega: (fila.codigo_entrega as string | null) ?? null,
    motivo_rechazo: (fila.motivo_rechazo as string | null) ?? null,
    created_at: String(fila.created_at),
    aceptado_at: (fila.aceptado_at as string | null) ?? null,
    listo_at: (fila.listo_at as string | null) ?? null,
    en_camino_at: (fila.en_camino_at as string | null) ?? null,
    entregado_at: (fila.entregado_at as string | null) ?? null,
    cancelado_at: (fila.cancelado_at as string | null) ?? null,
    ventas: {
      folio: (fila.venta_folio as string | null) ?? null,
      estado: String(fila.venta_estado ?? "abierta"),
    },
  };
}

export async function enriquecerVentas(
  supabase: SupabaseClient,
  filas: FilaRpc[],
): Promise<PedidoDomicilioFila[]> {
  const ventaIds = [
    ...new Set(filas.map((f) => String(f.venta_id)).filter(Boolean)),
  ];
  const folios = new Map<string, { folio: string | null; estado: string }>();
  if (ventaIds.length > 0) {
    const { data: ventas } = await supabase
      .from("ventas")
      .select("id, folio, estado")
      .in("id", ventaIds);
    for (const v of ventas ?? []) {
      folios.set(String(v.id), {
        folio: v.folio,
        estado: String(v.estado),
      });
    }
  }
  return filas.map((fila) => {
    const base = aFilaPedido({
      ...fila,
      venta_folio: folios.get(String(fila.venta_id))?.folio ?? null,
      venta_estado: folios.get(String(fila.venta_id))?.estado ?? "abierta",
    });
    return base;
  });
}

async function fallbackDirecto(
  supabase: SupabaseClient,
  estados: string[],
  orden: "asc" | "desc",
  desdeHoy = false,
): Promise<{ data: PedidoDomicilioFila[]; error: string | null }> {
  let query = supabase
    .from("pedidos_domicilio")
    .select("*")
    .in("estado", estados)
    .order("created_at", { ascending: orden === "asc" });

  if (desdeHoy) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    query = query.gte("created_at", d.toISOString());
  }

  const { data, error } = await query;
  if (error) {
    return { data: [], error: error.message };
  }
  const filas = await enriquecerVentas(supabase, (data ?? []) as FilaRpc[]);
  return { data: filas, error: null };
}

const ESTADOS_ACTIVOS_TABLERO = [
  "pendiente",
  "en_preparacion",
  "listo",
  "en_camino",
] as const;

export async function cargarPedidosActivosTablero(
  supabase: SupabaseClient,
): Promise<{ data: PedidoDomicilioFila[]; error: string | null; aviso: string | null }> {
  const directo = await fallbackDirecto(
    supabase,
    [...ESTADOS_ACTIVOS_TABLERO],
    "asc",
  );
  if (!directo.error) {
    return { data: directo.data, error: null, aviso: null };
  }

  const { data, error } = await supabase.rpc("pedidos_domicilio_lista_activos");
  if (!error && Array.isArray(data)) {
    return {
      data: data.map((fila) => aFilaPedido(fila as FilaRpc)),
      error: null,
      aviso: `Lectura directa falló (${directo.error}). Usando RPC del tablero.`,
    };
  }

  const aviso =
    error?.code === "PGRST202" || error?.message.includes("pedidos_domicilio_lista")
      ? "Aplica la migración del tablero en Supabase (pedidos_domicilio_lista_activos)."
      : error
        ? `Tablero en modo alterno: ${error.message}`
        : null;
  return { data: [], error: directo.error ?? error?.message ?? "Sin datos", aviso };
}

export async function cargarPedidosTerminadosTablero(
  supabase: SupabaseClient,
  inicioDelDiaIso: string,
): Promise<{ data: PedidoDomicilioFila[]; error: string | null }> {
  const { data, error } = await supabase.rpc(
    "pedidos_domicilio_lista_terminados_hoy",
  );
  if (!error && Array.isArray(data)) {
    return { data: data.map((fila) => aFilaPedido(fila as FilaRpc)), error: null };
  }

  return fallbackDirecto(
    supabase,
    ["entregado", "rechazado", "cancelado"],
    "desc",
    true,
  ).then((r) => {
    if (r.data.length > 0) {
      return r;
    }
    return fallbackDirecto(
      supabase,
      ["entregado", "rechazado", "cancelado"],
      "desc",
    ).then((r2) => ({
      data: r2.data.filter((p) => p.created_at >= inicioDelDiaIso),
      error: r2.error,
    }));
  });
}