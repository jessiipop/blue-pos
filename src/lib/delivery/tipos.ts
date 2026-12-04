export type PedidoDeliveryFila = {
  id: string;
  venta_folio: string | null;
  estado: string;
  nombre_contacto: string | null;
  telefono: string | null;
  calle: string | null;
  numero: string | null;
  colonia: string | null;
  cp: string | null;
  referencias: string | null;
  metodo_pago: string | null;
  pago_estado: string;
  total: number | null;
  repartidor: string | null;
  en_camino_at: string | null;
};