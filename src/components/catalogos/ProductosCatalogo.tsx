"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase";
import {
  TIPOS_PRODUCTO,
  esTipoProducto,
  type Producto,
} from "@/lib/catalogos/tipos";
import { nombreRequerido, precioValido } from "@/lib/catalogos/validacion";
import { etiquetaProducto } from "@/lib/catalogos/etiquetas";
import { SelectCategoria, SelectUnidad } from "@/components/catalogos/selects";
import { selectClassName } from "@/components/catalogos/selects/selectStyles";
import {
  badgeBase,
  btnContorno,
  btnNaranja,
  btnPeligro,
  btnPrincipal,
  contenedorLista,
  etiqueta,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { CatalogoLayout, inputClassName } from "./CatalogoLayout";

type ProductoFila = Producto & {
  categorias: { nombre: string } | { nombre: string }[] | null;
  unidades: { abreviatura: string } | { abreviatura: string }[] | null;
};

function relacionUno<T>(
  rel: T | T[] | null,
): T | null {
  if (!rel) {
    return null;
  }
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

const COLUMNAS_PRODUCTO =
  "id, nombre, tipo, categoria_id, unidad_id, precio, codigo, activo, created_at";

type ProductoBase = Omit<ProductoFila, "categorias" | "unidades">;

/** La base remota no tiene la FK productos → categorias, así que PostgREST no puede embeberla. */
async function listarProductos(
  supabase: NonNullable<ReturnType<typeof getSupabaseBrowser>>,
): Promise<{ filas: ProductoFila[]; error: string | null }> {
  const [productos, categorias, unidades] = await Promise.all([
    supabase.from("productos").select(COLUMNAS_PRODUCTO).order("nombre"),
    supabase.from("categorias").select("id, nombre"),
    supabase.from("unidades").select("id, abreviatura"),
  ]);

  const fallo = productos.error ?? categorias.error ?? unidades.error;
  if (fallo) {
    return { filas: [], error: fallo.message };
  }

  const nombreCategoria = new Map(
    (categorias.data ?? []).map((fila) => [fila.id, fila.nombre]),
  );
  const abreviaturaUnidad = new Map(
    (unidades.data ?? []).map((fila) => [fila.id, fila.abreviatura]),
  );

  const filas = ((productos.data ?? []) as ProductoBase[]).map((fila) => ({
    ...fila,
    categorias: nombreCategoria.has(fila.categoria_id ?? "")
      ? { nombre: nombreCategoria.get(fila.categoria_id ?? "") ?? "" }
      : null,
    unidades: abreviaturaUnidad.has(fila.unidad_id ?? "")
      ? { abreviatura: abreviaturaUnidad.get(fila.unidad_id ?? "") ?? "" }
      : null,
  }));

  return { filas, error: null };
}

export function ProductosCatalogo() {
  const supabase = getSupabaseBrowser();
  const [filas, setFilas] = useState<ProductoFila[]>([]);
  const [cargando, setCargando] = useState(Boolean(supabase));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(
    supabase ? null : "Faltan las variables de Supabase.",
  );
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<string>("directo");
  const [categoriaId, setCategoriaId] = useState("");
  const [unidadId, setUnidadId] = useState("");
  const [precio, setPrecio] = useState("");
  const [codigo, setCodigo] = useState("");
  const [activo, setActivo] = useState(true);

  const cargar = useCallback(async (mostrarCarga = false) => {
    if (!supabase) {
      return;
    }
    if (mostrarCarga) {
      setCargando(true);
    }
    setError(null);
    const { filas: siguientes, error: qError } = await listarProductos(supabase);
    if (qError) {
      setError(qError);
      setFilas([]);
    } else {
      setFilas(siguientes);
    }
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) {
      return;
    }
    let activo = true;
    void (async () => {
      const { filas: siguientes, error: qError } = await listarProductos(supabase);
      if (!activo) {
        return;
      }
      if (qError) {
        setError(qError);
        setFilas([]);
      } else {
        setFilas(siguientes);
      }
      setCargando(false);
    })();
    return () => {
      activo = false;
    };
  }, [supabase]);

  function limpiarFormulario() {
    setEditId(null);
    setNombre("");
    setTipo("directo");
    setCategoriaId("");
    setUnidadId("");
    setPrecio("");
    setCodigo("");
    setActivo(true);
  }

  function empezarEdicion(fila: ProductoFila) {
    setEditId(fila.id);
    setNombre(fila.nombre);
    setTipo(fila.tipo);
    setCategoriaId(fila.categoria_id ?? "");
    setUnidadId(fila.unidad_id ?? "");
    setPrecio(fila.precio != null ? String(fila.precio) : "");
    setCodigo(fila.codigo ?? "");
    setActivo(fila.activo);
    setMensaje(null);
    setError(null);
  }

  async function guardar(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) {
      return;
    }
    setMensaje(null);
    const nombreErr = nombreRequerido(nombre);
    const precioErr = precioValido(precio);
    if (!esTipoProducto(tipo)) {
      setError("Elige un tipo de producto válido.");
      return;
    }
    if (nombreErr || precioErr) {
      setError([nombreErr, precioErr].filter(Boolean).join(" "));
      return;
    }

    setGuardando(true);
    setError(null);
    const payload = {
      nombre: nombre.trim(),
      tipo,
      categoria_id: categoriaId || null,
      unidad_id: unidadId || null,
      precio: precio.trim() ? Number(precio) : null,
      codigo: codigo.trim() || null,
      activo,
    };

    const { error: writeError } = editId
      ? await supabase.from("productos").update(payload).eq("id", editId)
      : await supabase.from("productos").insert(payload);

    setGuardando(false);
    if (writeError) {
      setError(writeError.message);
      return;
    }

    setMensaje(editId ? "Producto actualizado." : "Producto creado.");
    limpiarFormulario();
    await cargar(true);
  }

  async function eliminar(id: string) {
    if (
      !supabase ||
      !confirm(
        "¿Eliminar este producto? Si tiene existencias o movimientos, la base puede rechazarlo.",
      )
    ) {
      return;
    }
    setError(null);
    setMensaje(null);
    const { error: delError } = await supabase
      .from("productos")
      .delete()
      .eq("id", id);
    if (delError) {
      setError(delError.message);
      return;
    }
    setMensaje("Producto eliminado.");
    if (editId === id) {
      limpiarFormulario();
    }
    await cargar(true);
  }

  function badgeTipo(t: string) {
    if (t === "preparado") return `${badgeBase} bg-lima text-bosque`;
    if (t === "combo") return `${badgeBase} bg-bosque text-lima`;
    if (t === "insumo") return `${badgeBase} text-salvia ring-1 ring-inset ring-borde`;
    return `${badgeBase} bg-crema text-bosque ring-1 ring-inset ring-bosque`;
  }

  function iniciales(nombre: string) {
    const p = nombre.trim().split(/\s+/).slice(0, 2);
    return p.map((x) => x[0]?.toLowerCase() ?? "").join("") || "hl";
  }

  function thumbClass(tipo: string) {
    if (tipo === "preparado") return "bg-lima text-bosque";
    if (tipo === "combo") return "bg-naranja text-white";
    if (tipo === "insumo") return "bg-crema text-salvia ring-1 ring-borde";
    return "bg-bosque text-crema";
  }

  return (
    <CatalogoLayout
      eyebrow="Catálogo"
      tituloPagina={
        <>
          Todo lo que <i className="text-lima not-italic">servimos</i>
        </>
      }
      error={error}
      mensaje={mensaje}
    >
      <section className={tarjetaClara}>
        <h2 className="font-serif text-[22px] text-bosque">
          {editId ? "Editar producto" : "Nuevo producto"}
        </h2>
        <form
          onSubmit={(e) => void guardar(e)}
          className="mt-4 grid max-w-lg gap-3 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">Nombre</span>
            <input
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className={inputClassName}
              disabled={guardando}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Tipo</span>
            <select
              required
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className={selectClassName}
              disabled={guardando}
            >
              {TIPOS_PRODUCTO.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Código (opcional)</span>
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              className={inputClassName}
              disabled={guardando}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Categoría</span>
            <SelectCategoria
              value={categoriaId}
              onChange={setCategoriaId}
              permitirVacio
              disabled={guardando}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Unidad</span>
            <SelectUnidad
              value={unidadId}
              onChange={setUnidadId}
              permitirVacio
              disabled={guardando}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Precio (opcional)</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className={inputClassName}
              disabled={guardando}
            />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
              disabled={guardando}
            />
            <span className="font-medium">Activo (visible en inventario y ventas)</span>
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={guardando}
              className={editId ? btnPrincipal : btnNaranja}
            >
              {guardando ? "Guardando…" : editId ? "Actualizar" : "Crear"}
            </button>
            {editId ? (
              <button type="button" onClick={limpiarFormulario} className={btnContorno}>
                Cancelar edición
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <div className={contenedorLista}>
        {cargando ? (
          <p className="px-7 py-6 text-[13px] text-salvia">Cargando…</p>
        ) : filas.length === 0 ? (
          <p className="px-7 py-6 text-[13px] text-salvia">Sin productos todavía.</p>
        ) : (
          <table className="w-full min-w-[40rem] text-left text-[15px]">
            <thead>
              <tr className={etiqueta}>
                <th className="px-7 py-4 text-tinta">Producto</th>
                <th className="px-4 py-4 text-tinta">Tipo</th>
                <th className="px-4 py-4 text-tinta">Precio</th>
                <th className="px-4 py-4 text-tinta">Activo</th>
                <th className="px-7 py-4 text-tinta"> </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => {
                const cat = relacionUno(fila.categorias);
                return (
                  <tr
                    key={fila.id}
                    className={`border-t border-borde-suave hover:bg-hover ${!fila.activo ? "opacity-50" : ""}`}
                  >
                    <td className="px-7 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-serif text-[22px] italic ${thumbClass(fila.tipo)}`}
                        >
                          {iniciales(fila.nombre)}
                        </span>
                        <span>
                          <span className="font-medium text-tinta">
                            {etiquetaProducto(fila.nombre, fila.codigo)}
                          </span>
                          {cat ? (
                            <span className="mt-0.5 block text-[13px] text-salvia">
                              {cat.nombre}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={badgeTipo(fila.tipo)}>{fila.tipo}</span>
                    </td>
                    <td className="px-4 py-3 font-serif text-[22px] text-bosque">
                      {fila.tipo === "insumo" || fila.precio == null
                        ? "No se vende"
                        : new Intl.NumberFormat("es-MX", {
                            style: "currency",
                            currency: "MXN",
                          }).format(fila.precio)}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-salvia">
                      {fila.activo ? "Sí" : "No"}
                    </td>
                    <td className="px-7 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => empezarEdicion(fila)}
                          className={btnContorno}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void eliminar(fila.id)}
                          className={btnPeligro}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </CatalogoLayout>
  );
}