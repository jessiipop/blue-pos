import type { EstadoPedidoDomicilio, PedidoDomicilioFila } from "@/lib/domicilio/tipos";

const ACTIVOS_TABLERO: EstadoPedidoDomicilio[] = [
  "pendiente",
  "en_preparacion",
  "listo",
  "en_camino",
];

export function columnaTableroPedido(
  pedido: Pick<PedidoDomicilioFila, "estado" | "tipo_entrega">,
): EstadoPedidoDomicilio | null {
  if (!ACTIVOS_TABLERO.includes(pedido.estado)) {
    return null;
  }
  return pedido.estado;
}

export function pedidoVaEnColumna(
  pedido: Pick<PedidoDomicilioFila, "estado" | "tipo_entrega">,
  columna: EstadoPedidoDomicilio,
): boolean {
  return columnaTableroPedido(pedido) === columna;
}