export type TipoEntregaTienda = "envio" | "recoger";

export type MetodoPagoTienda = "tarjeta" | "en_tienda";

export type LineaCarritoTienda = {
  productoId: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  esCombo: boolean;
};

export type ProductoCatalogoCliente = {
  id: string;
  nombre: string;
  codigo: string | null;
  tipo: string;
  precio: number;
  disponible: boolean;
};