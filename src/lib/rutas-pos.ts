/** Rutas del host POS (evitar strings dispersos al renombrar). */

export const RUTA_MOSTRADOR = "/mostrador";
export const RUTA_PEDIDOS_TABLERO = "/pedidos";
export const RUTA_PEDIDOS_CONFIG = "/pedidos/configuracion";

export function rutaPedidosPagar(pedidoId: string): string {
  return `/pedidos/pagar/${pedidoId}`;
}

/** Legado: redirige en next.config a /pedidos. */
export const RUTA_DOMICILIO_LEGACY = "/domicilio";