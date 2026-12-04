import { listarProductosCatalogo } from "@/lib/catalogo/productos";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductoCatalogoCliente } from "@/lib/tienda/tipos";

const TIPOS_VENDIBLES = new Set(["directo", "preparado", "combo"]);

function normalizarFila(fila: Record<string, unknown>): ProductoCatalogoCliente | null {
  const id = fila.id;
  const nombre = fila.nombre;
  const tipo = fila.tipo;
  if (typeof id !== "string" || typeof nombre !== "string" || typeof tipo !== "string") {
    return null;
  }
  if (!TIPOS_VENDIBLES.has(tipo)) {
    return null;
  }
  const precioRaw = fila.precio;
  const precio =
    precioRaw == null
      ? null
      : typeof precioRaw === "number"
        ? precioRaw
        : Number(precioRaw);
  if (precio == null || !Number.isFinite(precio) || precio < 0) {
    return null;
  }
  const disponibleRaw = fila.disponible;
  const disponible =
    typeof disponibleRaw === "boolean" ? disponibleRaw : true;

  return {
    id,
    nombre,
    codigo: typeof fila.codigo === "string" ? fila.codigo : null,
    tipo,
    precio,
    disponible,
  };
}

async function fallbackDesdeProductos(
  supabase: SupabaseClient,
): Promise<{ data: ProductoCatalogoCliente[]; error: string | null }> {
  const { data: lista, error } = await listarProductosCatalogo({
    soloActivos: true,
    excluirTipos: ["insumo"],
  });
  if (error) {
    return {
      data: [],
      error: error.kind === "config" ? "Faltan variables de Supabase." : error.message,
    };
  }
  const items: ProductoCatalogoCliente[] = [];
  for (const p of lista ?? []) {
    if (!TIPOS_VENDIBLES.has(p.tipo) || p.precio == null) {
      continue;
    }
    items.push({
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo,
      tipo: p.tipo,
      precio: p.precio,
      disponible: true,
    });
  }
  return { data: items, error: null };
}

export async function cargarCatalogoCliente(
  supabase: SupabaseClient,
): Promise<{ data: ProductoCatalogoCliente[]; error: string | null; aviso: string | null }> {
  const { data, error: rpcError } = await supabase.rpc("catalogo_cliente");

  if (!rpcError && Array.isArray(data)) {
    const items = data
      .map((fila) => normalizarFila(fila as Record<string, unknown>))
      .filter((p): p is ProductoCatalogoCliente => p != null);
    return { data: items, error: null, aviso: null };
  }

  const fallback = await fallbackDesdeProductos(supabase);
  const aviso =
    rpcError?.message.includes("catalogo_cliente") ||
    rpcError?.code === "PGRST202"
      ? "Catálogo en modo demo: aplica la migración de tienda en Supabase para stock en tiempo real."
      : rpcError
        ? `Usando catálogo alternativo (${rpcError.message}).`
        : null;

  return { data: fallback.data, error: fallback.error, aviso };
}