import {
  listarInsumosCatalogo,
  listarPreparadosCatalogo,
  mensajeErrorCatalogo,
  TIPO_PRODUCTO_INSUMO,
  TIPO_PRODUCTO_PREPARADO,
  type CatalogoError,
  type ProductoCatalogoResumen,
} from "@/lib/catalogo/productos";
import { getSupabaseBrowser } from "@/lib/supabase";

export type ProductoResumen = ProductoCatalogoResumen;

export type Receta = {
  id: string;
  producto_id: string;
  nombre: string;
  rendimiento: number;
};

export type RecetaInsumo = {
  id: string;
  insumo_id: string;
  cantidad: number;
  productos: (Pick<ProductoResumen, "nombre" | "codigo" | "tipo">) | null;
  unidad: string | null;
  precioInsumo: number | null;
};

export type InsumoCatalogoOpcion = ProductoResumen & {
  unidad: string | null;
};

export type TarjetaRecetaResumen = {
  producto: ProductoResumen;
  receta: Receta | null;
  lineas: RecetaInsumo[];
  costoEstimado: number | null;
};

function costoEstimadoReceta(lineas: RecetaInsumo[]): number | null {
  if (lineas.length === 0) return null;
  let suma = 0;
  for (const fila of lineas) {
    const precio = fila.precioInsumo;
    if (precio == null || !Number.isFinite(precio)) return null;
    suma += fila.cantidad * precio;
  }
  return suma;
}

async function mapaUnidades(
  supabase: NonNullable<ReturnType<typeof getSupabaseBrowser>>,
): Promise<Map<string, string>> {
  const { data } = await supabase.from("unidades").select("id, abreviatura");
  return new Map((data ?? []).map((u) => [u.id, u.abreviatura]));
}

export type RecetasError = CatalogoError | { kind: "validation"; message: string };

function requiereCliente() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { supabase: null, error: { kind: "config" } as const };
  }
  return { supabase, error: null };
}

function validarCantidad(cantidad: number): string | null {
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    return "La cantidad debe ser mayor a cero.";
  }
  return null;
}

function validarRendimiento(rendimiento: number): string | null {
  if (!Number.isFinite(rendimiento) || rendimiento <= 0) {
    return "El rendimiento debe ser mayor a cero.";
  }
  return null;
}

export async function listarProductosPreparado(): Promise<{
  data: ProductoResumen[] | null;
  error: RecetasError | null;
}> {
  return listarPreparadosCatalogo();
}

export async function listarInsumosDisponibles(recetaId: string): Promise<{
  data: ProductoResumen[] | null;
  error: RecetasError | null;
}> {
  const { data: insumos, error: catError } = await listarInsumosCatalogo();
  if (catError) return { data: null, error: catError };
  const lista = insumos ?? [];

  if (!recetaId) {
    return { data: lista, error: null };
  }

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { data: null, error: configError };

  const { data: filas, error } = await supabase
    .from("receta_insumos")
    .select("insumo_id")
    .eq("receta_id", recetaId);

  if (error) {
    return { data: null, error: { kind: "supabase", message: error.message } };
  }

  const idsEnReceta = new Set((filas ?? []).map((f) => f.insumo_id));
  return {
    data: lista.filter((p) => !idsEnReceta.has(p.id)),
    error: null,
  };
}

export async function obtenerRecetaPorProducto(productoId: string): Promise<{
  data: Receta | null;
  error: RecetasError | null;
}> {
  const { supabase, error: configError } = requiereCliente();
  if (configError) return { data: null, error: configError };

  const { data, error } = await supabase
    .from("recetas")
    .select("id, producto_id, nombre, rendimiento")
    .eq("producto_id", productoId)
    .maybeSingle();

  if (error) {
    return { data: null, error: { kind: "supabase", message: error.message } };
  }
  if (!data) {
    return { data: null, error: null };
  }

  return {
    data: {
      id: data.id,
      producto_id: data.producto_id,
      nombre: data.nombre,
      rendimiento: Number(data.rendimiento),
    },
    error: null,
  };
}

export async function crearReceta(input: {
  productoId: string;
  nombre: string;
  rendimiento: number;
}): Promise<{ data: Receta | null; error: RecetasError | null }> {
  const nombre = input.nombre.trim();
  if (!nombre) {
    return {
      data: null,
      error: { kind: "validation", message: "El nombre de la receta es obligatorio." },
    };
  }

  const rendimientoError = validarRendimiento(input.rendimiento);
  if (rendimientoError) {
    return { data: null, error: { kind: "validation", message: rendimientoError } };
  }

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { data: null, error: configError };

  const { data: producto, error: productoError } = await supabase
    .from("productos")
    .select("id, tipo, activo")
    .eq("id", input.productoId)
    .maybeSingle();

  if (productoError) {
    return { data: null, error: { kind: "supabase", message: productoError.message } };
  }
  if (!producto?.activo || producto.tipo !== TIPO_PRODUCTO_PREPARADO) {
    return {
      data: null,
      error: {
        kind: "validation",
        message: "Solo un producto activo tipo preparado puede tener receta.",
      },
    };
  }

  const { data, error } = await supabase
    .from("recetas")
    .insert({
      producto_id: input.productoId,
      nombre,
      rendimiento: input.rendimiento,
    })
    .select("id, producto_id, nombre, rendimiento")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        data: null,
        error: {
          kind: "validation",
          message: "Este preparado ya tiene una receta.",
        },
      };
    }
    return { data: null, error: { kind: "supabase", message: error.message } };
  }

  return {
    data: {
      id: data.id,
      producto_id: data.producto_id,
      nombre: data.nombre,
      rendimiento: Number(data.rendimiento),
    },
    error: null,
  };
}

export async function actualizarReceta(
  id: string,
  input: { nombre: string; rendimiento: number },
): Promise<{ error: RecetasError | null }> {
  const nombre = input.nombre.trim();
  if (!nombre) {
    return {
      error: { kind: "validation", message: "El nombre de la receta es obligatorio." },
    };
  }

  const rendimientoError = validarRendimiento(input.rendimiento);
  if (rendimientoError) {
    return { error: { kind: "validation", message: rendimientoError } };
  }

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { error: configError };

  const { error } = await supabase
    .from("recetas")
    .update({ nombre, rendimiento: input.rendimiento })
    .eq("id", id);

  if (error) {
    return { error: { kind: "supabase", message: error.message } };
  }
  return { error: null };
}

export async function listarInsumos(recetaId: string): Promise<{
  data: RecetaInsumo[] | null;
  error: RecetasError | null;
}> {
  const { supabase, error: configError } = requiereCliente();
  if (configError) return { data: null, error: configError };

  const { data, error } = await supabase
    .from("receta_insumos")
    .select("id, insumo_id, cantidad")
    .eq("receta_id", recetaId)
    .order("id");

  if (error) {
    return { data: null, error: { kind: "supabase", message: error.message } };
  }

  const ids = [...new Set((data ?? []).map((row) => row.insumo_id).filter(Boolean))];
  const productos = new Map<
    string,
    { nombre: string; codigo: string | null; tipo: string }
  >();

  const precios = new Map<string, number | null>();
  const unidadPorInsumo = new Map<string, string | null>();

  if (ids.length > 0) {
    const [catalogoRes, unidadesMap] = await Promise.all([
      supabase
        .from("productos")
        .select("id, nombre, codigo, tipo, precio, unidad_id")
        .in("id", ids),
      mapaUnidades(supabase),
    ]);

    const { data: catalogo, error: catalogoError } = catalogoRes;

    if (catalogoError) {
      return { data: null, error: { kind: "supabase", message: catalogoError.message } };
    }

    for (const producto of catalogo ?? []) {
      productos.set(producto.id, {
        nombre: producto.nombre,
        codigo: producto.codigo,
        tipo: producto.tipo,
      });
      precios.set(
        producto.id,
        producto.precio == null ? null : Number(producto.precio),
      );
      unidadPorInsumo.set(
        producto.id,
        producto.unidad_id ? (unidadesMap.get(producto.unidad_id) ?? null) : null,
      );
    }
  }

  const filas: RecetaInsumo[] = (data ?? []).map((row) => ({
    id: row.id,
    insumo_id: row.insumo_id,
    cantidad: Number(row.cantidad),
    productos: productos.get(row.insumo_id) ?? null,
    unidad: unidadPorInsumo.get(row.insumo_id) ?? null,
    precioInsumo: precios.get(row.insumo_id) ?? null,
  }));

  return { data: filas, error: null };
}

export async function listarInsumosDisponiblesConUnidad(recetaId: string): Promise<{
  data: InsumoCatalogoOpcion[] | null;
  error: RecetasError | null;
}> {
  const { data: insumos, error: catError } = await listarInsumosCatalogo();
  if (catError) return { data: null, error: catError };
  const lista = insumos ?? [];

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { data: null, error: configError };

  const unidadesMap = await mapaUnidades(supabase);

  const { data: filasFull, error: fullError } = await supabase
    .from("productos")
    .select("id, unidad_id")
    .eq("tipo", TIPO_PRODUCTO_INSUMO)
    .eq("activo", true);

  if (fullError) {
    return { data: null, error: { kind: "supabase", message: fullError.message } };
  }

  const unidadIdPorProducto = new Map(
    (filasFull ?? []).map((f) => [f.id, f.unidad_id as string | null]),
  );

  let disponibles = lista;
  if (recetaId) {
    const { data: filas, error } = await supabase
      .from("receta_insumos")
      .select("insumo_id")
      .eq("receta_id", recetaId);

    if (error) {
      return { data: null, error: { kind: "supabase", message: error.message } };
    }
    const idsEnReceta = new Set((filas ?? []).map((f) => f.insumo_id));
    disponibles = lista.filter((p) => !idsEnReceta.has(p.id));
  }

  return {
    data: disponibles.map((p) => {
      const unidadId = unidadIdPorProducto.get(p.id);
      return {
        ...p,
        unidad: unidadId ? (unidadesMap.get(unidadId) ?? null) : null,
      };
    }),
    error: null,
  };
}

export async function listarTarjetasRecetas(): Promise<{
  data: TarjetaRecetaResumen[] | null;
  error: RecetasError | null;
}> {
  const { data: preparados, error: prepError } = await listarProductosPreparado();
  if (prepError) return { data: null, error: prepError };
  const listaPrep = preparados ?? [];
  if (listaPrep.length === 0) return { data: [], error: null };

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { data: null, error: configError };

  const idsPrep = listaPrep.map((p) => p.id);
  const { data: recetas, error: recetasError } = await supabase
    .from("recetas")
    .select("id, producto_id, nombre, rendimiento")
    .in("producto_id", idsPrep);

  if (recetasError) {
    return { data: null, error: { kind: "supabase", message: recetasError.message } };
  }

  const recetaPorProducto = new Map<string, Receta>();
  for (const r of recetas ?? []) {
    if (r.producto_id) {
      recetaPorProducto.set(r.producto_id, {
        id: r.id,
        producto_id: r.producto_id,
        nombre: r.nombre,
        rendimiento: Number(r.rendimiento),
      });
    }
  }

  const recetaIds = [...recetaPorProducto.values()].map((r) => r.id);
  const lineasPorReceta = new Map<string, RecetaInsumo[]>();

  if (recetaIds.length > 0) {
    await Promise.all(
      recetaIds.map(async (recetaId) => {
        const res = await listarInsumos(recetaId);
        if (!res.error && res.data) {
          lineasPorReceta.set(recetaId, res.data);
        }
      }),
    );
  }

  const tarjetas: TarjetaRecetaResumen[] = listaPrep.map((producto) => {
    const receta = recetaPorProducto.get(producto.id) ?? null;
    const lineas = receta ? (lineasPorReceta.get(receta.id) ?? []) : [];
    return {
      producto,
      receta,
      lineas,
      costoEstimado: receta ? costoEstimadoReceta(lineas) : null,
    };
  });

  tarjetas.sort((a, b) => {
    const aSin = a.receta == null ? 0 : 1;
    const bSin = b.receta == null ? 0 : 1;
    if (aSin !== bSin) return aSin - bSin;
    return a.producto.nombre.localeCompare(b.producto.nombre, "es");
  });

  return { data: tarjetas, error: null };
}

export function lineaInsumoReceta(fila: RecetaInsumo): string {
  const nombre = fila.productos?.nombre ?? "Insumo";
  const cantidad = fila.cantidad;
  const cantidadTexto = Number.isInteger(cantidad)
    ? String(cantidad)
    : String(cantidad);
  const unidad = fila.unidad?.trim();
  return unidad ? `${nombre} · ${cantidadTexto} ${unidad}` : `${nombre} · ${cantidadTexto}`;
}

export async function agregarInsumo(input: {
  recetaId: string;
  insumoId: string;
  cantidad: number;
}): Promise<{ error: RecetasError | null }> {
  const cantidadError = validarCantidad(input.cantidad);
  if (cantidadError) {
    return { error: { kind: "validation", message: cantidadError } };
  }

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { error: configError };

  const { data: producto, error: productoError } = await supabase
    .from("productos")
    .select("id, tipo, activo")
    .eq("id", input.insumoId)
    .maybeSingle();

  if (productoError) {
    return { error: { kind: "supabase", message: productoError.message } };
  }
  if (!producto?.activo || producto.tipo !== TIPO_PRODUCTO_INSUMO) {
    return {
      error: {
        kind: "validation",
        message: "Solo productos activos tipo insumo pueden agregarse a la receta.",
      },
    };
  }

  const { error } = await supabase.from("receta_insumos").insert({
    receta_id: input.recetaId,
    insumo_id: input.insumoId,
    cantidad: input.cantidad,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        error: {
          kind: "validation",
          message: "Ese insumo ya está en la receta.",
        },
      };
    }
    return { error: { kind: "supabase", message: error.message } };
  }
  return { error: null };
}

export async function actualizarCantidadInsumo(
  id: string,
  cantidad: number,
): Promise<{ error: RecetasError | null }> {
  const cantidadError = validarCantidad(cantidad);
  if (cantidadError) {
    return { error: { kind: "validation", message: cantidadError } };
  }

  const { supabase, error: configError } = requiereCliente();
  if (configError) return { error: configError };

  const { error } = await supabase
    .from("receta_insumos")
    .update({ cantidad })
    .eq("id", id);

  if (error) {
    return { error: { kind: "supabase", message: error.message } };
  }
  return { error: null };
}

export async function quitarInsumo(id: string): Promise<{ error: RecetasError | null }> {
  const { supabase, error: configError } = requiereCliente();
  if (configError) return { error: configError };

  const { error } = await supabase.from("receta_insumos").delete().eq("id", id);

  if (error) {
    return { error: { kind: "supabase", message: error.message } };
  }
  return { error: null };
}

export function mensajeError(error: RecetasError): string {
  if (error.kind === "validation") {
    return error.message;
  }
  return mensajeErrorCatalogo(error);
}