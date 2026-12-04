export type ProductoCatalogoMostrador = {
  id: string;
  nombre: string;
  codigo: string | null;
  tipo: string;
  precio: number;
  disponible: boolean;
  categoriaId: string | null;
  categoriaNombre: string;
};

export type LineaCarritoMostrador = {
  productoId: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  esCombo: boolean;
};

export type TabFiltroTipoMostrador = "todos" | "bebidas" | "productos" | "combos";