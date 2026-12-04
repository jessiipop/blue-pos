import { folioDomicilioVisible } from "@/lib/domicilio/formato";
import type { LineaCarritoMostrador } from "@/lib/mostrador/tipos";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ResultadoPedidoMostrador = {
  pedidoId: string;
  ventaId: string;
  folio: string;
};

export async function crearPedidoMostrador(
  supabase: SupabaseClient,
  args: {
    lineas: LineaCarritoMostrador[];
    metodoPago: "efectivo" | "tarjeta";
    montoRecibido?: number;
    nombreContacto?: string;
    notas?: string;
  },
): Promise<ResultadoPedidoMostrador> {
  if (args.lineas.length === 0) {
    throw new Error("Agrega al menos un producto.");
  }

  const items = args.lineas.map((l) => ({
    producto_id: l.productoId,
    cantidad: l.cantidad,
  }));

  const contacto = {
    nombre_contacto: args.nombreContacto?.trim() || "En local",
    telefono: "0000000000",
  };

  const { data: pedidoId, error: rpcError } = await supabase.rpc(
    "crear_pedido_mostrador",
    {
      items,
      contacto,
      metodo_pago: args.metodoPago,
      p_monto_recibido:
        args.metodoPago === "efectivo" ? args.montoRecibido ?? null : null,
      p_notas: args.notas?.trim() || null,
    },
  );

  if (rpcError) {
    throw new Error(rpcError.message);
  }
  if (!pedidoId) {
    throw new Error("No se recibió el id del pedido.");
  }

  const { data: fila, error: qError } = await supabase
    .from("pedidos_domicilio")
    .select("venta_id, ventas ( folio )")
    .eq("id", pedidoId)
    .maybeSingle();

  if (qError) {
    throw new Error(qError.message);
  }

  const ventasRaw = fila?.ventas as
    | { folio: string | null }
    | { folio: string | null }[]
    | null
    | undefined;
  const ventas = Array.isArray(ventasRaw) ? (ventasRaw[0] ?? null) : (ventasRaw ?? null);
  const ventaId = String(fila?.venta_id ?? "");
  const folio = folioDomicilioVisible(ventas?.folio ?? null, ventaId);

  return {
    pedidoId: String(pedidoId),
    ventaId,
    folio,
  };
}