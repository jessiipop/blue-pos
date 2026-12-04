import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductoCatalogoMostrador } from "@/lib/mostrador/tipos";

function normalizarFila(fila: Record<string, unknown>): ProductoCatalogoMostrador | null {
  const id = fila.id;
  const nombre = fila.nombre;
  const tipo = fila.tipo;
  if (typeof id !== "string" || typeof nombre !== "string" || typeof tipo !== "string") {
    return null;
  }
  const precioRaw = fila.precio;
  const precio =
    typeof precioRaw === "number" ? precioRaw : Number(precioRaw);
  if (!Number.isFinite(precio) || precio < 0) {
    return null;
  }
  const disponibleRaw = fila.disponible;
  const disponible =
    typeof disponibleRaw === "boolean" ? disponibleRaw : true;
  const catId = fila.categoria_id;
  const catNombre = fila.categoria_nombre;

  return {
    id,
    nombre,
    codigo: typeof fila.codigo === "string" ? fila.codigo : null,
    tipo,
    precio,
    disponible,
    categoriaId: typeof catId === "string" ? catId : null,
    categoriaNombre:
      typeof catNombre === "string" && catNombre ? catNombre : "Sin categoría",
  };
}

export async function cargarCatalogoMostrador(
  supabase: SupabaseClient,
): Promise<{ data: ProductoCatalogoMostrador[]; error: string | null }> {
  const { data, error } = await supabase.rpc("catalogo_mostrador");
  if (error) {
    return { data: [], error: error.message };
  }
  const items: ProductoCatalogoMostrador[] = [];
  for (const fila of data ?? []) {
    const row = normalizarFila(fila as Record<string, unknown>);
    if (row) items.push(row);
  }
  return { data: items, error: null };
}