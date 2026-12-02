export type EstadoPedidoDomicilio =
  | "pendiente"
  | "en_preparacion"
  | "listo"
  | "en_camino"
  | "entregado"
  | "rechazado"
  | "cancelado";

export type PedidoDomicilioFila = {
  id: string;
  venta_id: string;
  cliente_id: string;
  estado: EstadoPedidoDomicilio;
  nombre_contacto: string | null;
  telefono: string | null;
  calle: string | null;
  numero: string | null;
  colonia: string | null;
  cp: string | null;
  referencias: string | null;
  notas: string | null;
  metodo_pago: string | null;
  pago_estado: string;
  paga_con: number | null;
  subtotal: number | null;
  costo_envio: number | null;
  total: number | null;
  tiempo_estimado_min: number | null;
  repartidor: string | null;
  motivo_rechazo: string | null;
  created_at: string;
  aceptado_at: string | null;
  listo_at: string | null;
  en_camino_at: string | null;
  entregado_at: string | null;
  cancelado_at: string | null;
  ventas: { folio: string | null; estado: string } | null;
};

export type PedidoEvento = {
  id: string;
  estado_anterior: string | null;
  estado_nuevo: string;
  nota: string | null;
  created_at: string;
};

export type LineaDetalle = {
  id: string;
  producto_id: string | null;
  cantidad: number;
  precio_unitario: number;
  notas: string | null;
  productos: { nombre: string; tipo: string } | null;
};

export type ConfigDomicilio = {
  recibiendo_pedidos: boolean;
  costo_envio: number | null;
  pedido_minimo: number | null;
  tiempo_base_min: number;
  codigos_postales: string[];
};