"use client";

import {
  actualizarCantidadInsumo,
  actualizarReceta,
  agregarInsumo,
  crearReceta,
  listarInsumos,
  listarInsumosDisponiblesConUnidad,
  mensajeError,
  obtenerRecetaPorProducto,
  quitarInsumo,
  type InsumoCatalogoOpcion,
  type ProductoResumen,
  type Receta,
  type RecetaInsumo,
} from "@/lib/recetas";
import {
  bannerError,
  btnContorno,
  btnPrincipal,
  inputHoja,
} from "@/components/hoja-lenta/classes";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Props = {
  producto: ProductoResumen;
  abrirCrear: boolean;
  onClose: () => void;
  onActualizado: () => void;
};

export function RecetasPanel({
  producto,
  abrirCrear,
  onClose,
  onActualizado,
}: Props) {
  const productoId = producto.id;
  const [receta, setReceta] = useState<Receta | null>(null);
  const [nombreReceta, setNombreReceta] = useState("");
  const [rendimiento, setRendimiento] = useState("1");
  const [insumos, setInsumos] = useState<RecetaInsumo[]>([]);
  const [insumosCatalogo, setInsumosCatalogo] = useState<InsumoCatalogoOpcion[]>([]);
  const [insumoId, setInsumoId] = useState("");
  const [cantidadNueva, setCantidadNueva] = useState("1");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cantidadEdit, setCantidadEdit] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarDetalle = useCallback(async () => {
    setBusy(true);
    setError(null);

    const recetaRes = await obtenerRecetaPorProducto(productoId);
    if (recetaRes.error) {
      setError(mensajeError(recetaRes.error));
      setBusy(false);
      setLoading(false);
      return;
    }

    const recetaActual = recetaRes.data;

    if (recetaActual) {
      setReceta(recetaActual);
      setNombreReceta(recetaActual.nombre);
      setRendimiento(String(recetaActual.rendimiento));

      const [insRes, insumosCatRes] = await Promise.all([
        listarInsumos(recetaActual.id),
        listarInsumosDisponiblesConUnidad(recetaActual.id),
      ]);
      setBusy(false);
      setLoading(false);

      if (insRes.error) {
        setError(mensajeError(insRes.error));
        setInsumos([]);
      } else {
        setInsumos(insRes.data ?? []);
      }

      if (insumosCatRes.error) {
        setError((prev) => prev ?? mensajeError(insumosCatRes.error!));
        setInsumosCatalogo([]);
      } else {
        const catalogo = insumosCatRes.data ?? [];
        setInsumosCatalogo(catalogo);
        setInsumoId((prev) =>
          catalogo.some((p) => p.id === prev) ? prev : (catalogo[0]?.id ?? ""),
        );
      }
    } else {
      setReceta(null);
      setInsumos([]);
      setNombreReceta(producto.nombre);
      setRendimiento("1");

      const insumosCatRes = await listarInsumosDisponiblesConUnidad("");
      setBusy(false);
      setLoading(false);

      if (insumosCatRes.error) {
        setError(mensajeError(insumosCatRes.error));
        setInsumosCatalogo([]);
      } else {
        const catalogo = insumosCatRes.data ?? [];
        setInsumosCatalogo(catalogo);
        setInsumoId(catalogo[0]?.id ?? "");
      }
    }
  }, [producto.nombre, productoId]);

  useEffect(() => {
    setLoading(true);
    setEditingId(null);
    void cargarDetalle();
  }, [cargarDetalle]);

  async function onCrearReceta() {
    const rendimientoNum = Number.parseFloat(rendimiento.replace(",", "."));
    setBusy(true);
    setError(null);
    const { data, error: submitError } = await crearReceta({
      productoId,
      nombre: nombreReceta,
      rendimiento: rendimientoNum,
    });
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    if (data) {
      setReceta(data);
      onActualizado();
      await cargarDetalle();
    }
  }

  async function onGuardarDetalle() {
    if (!receta) {
      await onCrearReceta();
      return;
    }
    const rendimientoNum = Number.parseFloat(rendimiento.replace(",", "."));
    setBusy(true);
    setError(null);
    const { error: submitError } = await actualizarReceta(receta.id, {
      nombre: nombreReceta,
      rendimiento: rendimientoNum,
    });
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    setReceta({
      ...receta,
      nombre: nombreReceta.trim(),
      rendimiento: rendimientoNum,
    });
    onActualizado();
  }

  async function onAgregar() {
    if (!receta || !insumoId) return;
    const cantidad = Number.parseFloat(cantidadNueva.replace(",", "."));
    setBusy(true);
    setError(null);
    const { error: submitError } = await agregarInsumo({
      recetaId: receta.id,
      insumoId,
      cantidad,
    });
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    setCantidadNueva("1");
    onActualizado();
    await cargarDetalle();
  }

  async function onGuardarCantidad(filaId: string) {
    const cantidad = Number.parseFloat(cantidadEdit.replace(",", "."));
    setBusy(true);
    setError(null);
    const { error: submitError } = await actualizarCantidadInsumo(filaId, cantidad);
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    setEditingId(null);
    onActualizado();
    await cargarDetalle();
  }

  async function onQuitar(filaId: string) {
    setBusy(true);
    setError(null);
    const { error: submitError } = await quitarInsumo(filaId);
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    onActualizado();
    await cargarDetalle();
  }

  const selectClass =
    "h-[46px] w-full min-w-0 rounded-full border border-borde bg-crema px-4 text-[15px] text-tinta outline-none focus:border-bosque disabled:opacity-60";

  return (
  <>
    <button
      type="button"
      className="fixed inset-0 z-30 bg-bosque/25"
      aria-label="Cerrar panel"
      onClick={onClose}
    />
    <aside
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[440px] flex-col border-l border-borde bg-white"
      aria-labelledby="panel-receta-titulo"
    >
      <div className="flex items-start justify-between gap-3 border-b border-borde-suave px-5 py-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-salvia">
            {producto.nombre}
          </p>
          <h2
            id="panel-receta-titulo"
            className="mt-1 font-serif text-[28px] leading-none text-bosque"
          >
            Receta
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`${btnContorno} min-h-[44px] px-4 text-[14px]`}
        >
          Cerrar
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
        {loading ? (
          <p className="text-[13px] text-salvia" role="status">
            Cargando…
          </p>
        ) : (
        <>
          <section className="flex flex-col gap-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[.14em] text-salvia">
              Detalles
            </h3>
            <label className="flex flex-col gap-1.5 text-[15px]">
              <span className="font-medium text-tinta">Nombre</span>
              <input
                type="text"
                value={nombreReceta}
                onChange={(e) => setNombreReceta(e.target.value)}
                disabled={busy}
                className={inputHoja}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[15px]">
              <span className="font-medium text-tinta">
                ¿Cuántas porciones salen?
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={rendimiento}
                onChange={(e) => setRendimiento(e.target.value)}
                disabled={busy}
                className={inputHoja}
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onGuardarDetalle()}
              className={btnPrincipal}
            >
              {receta ? "Guardar" : "Crear receta"}
            </button>
            {!receta && abrirCrear ? (
              <p className="text-[13px] text-salvia">
                Completa los detalles y pulsa Crear receta para empezar a agregar
                insumos.
              </p>
            ) : null}
          </section>

          {receta ? (
            <>
              <section className="flex flex-col gap-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-[.14em] text-salvia">
                  Insumos
                </h3>
                {insumos.length === 0 ? (
                  <p className="text-[13px] text-salvia">
                    Aún no hay insumos en esta receta.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {insumos.map((fila) => {
                      const nombre = fila.productos?.nombre ?? "Insumo";
                      const editando = editingId === fila.id;

                      return (
                        <li
                          key={fila.id}
                          className="rounded-[22px] border border-borde-suave bg-hover/50 px-4 py-3"
                        >
                          <p className="font-medium text-tinta">{nombre}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {editando ? (
                              <>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={cantidadEdit}
                                  onChange={(e) => setCantidadEdit(e.target.value)}
                                  className="h-[40px] w-24 rounded-full border border-borde px-3 text-[14px]"
                                  aria-label="Nueva cantidad"
                                />
                                {fila.unidad ? (
                                  <span className="text-[13px] text-salvia">
                                    {fila.unidad}
                                  </span>
                                ) : null}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void onGuardarCantidad(fila.id)}
                                  className={`${btnPrincipal} min-h-[40px] px-4 text-[14px]`}
                                >
                                  Listo
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className={`${btnContorno} min-h-[40px] px-4 text-[14px]`}
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="text-[13px] text-salvia">
                                  {fila.cantidad}
                                  {fila.unidad ? ` ${fila.unidad}` : ""}
                                </span>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setEditingId(fila.id);
                                    setCantidadEdit(String(fila.cantidad));
                                  }}
                                  className={`${btnContorno} min-h-[40px] px-4 text-[14px]`}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void onQuitar(fila.id)}
                                  className="min-h-[40px] rounded-full border border-borde px-4 text-[14px] font-semibold text-naranja-texto disabled:opacity-60"
                                >
                                  Quitar
                                </button>
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="flex flex-col gap-3 border-t border-borde-suave pt-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[.14em] text-salvia">
                  Agregar insumo
                </h3>
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[15px] font-medium text-tinta">Insumo</span>
                    <select
                      value={insumoId}
                      onChange={(e) => setInsumoId(e.target.value)}
                      disabled={busy || insumosCatalogo.length === 0}
                      className={selectClass}
                    >
                      {insumosCatalogo.length === 0 ? (
                        <option value="">Sin insumos en catálogo</option>
                      ) : (
                        insumosCatalogo.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                            {p.unidad ? ` · ${p.unidad}` : ""}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                  {insumosCatalogo.length === 0 ? (
                    <p className="text-[13px] text-salvia">
                      <Link
                        href="/catalogos?tipo=insumo"
                        className="font-semibold text-bosque underline"
                      >
                        Alta de insumos
                      </Link>{" "}
                      en el catálogo.
                    </p>
                  ) : null}
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[15px] font-medium text-tinta">Cantidad</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cantidadNueva}
                      onChange={(e) => setCantidadNueva(e.target.value)}
                      className={inputHoja}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !insumoId || insumosCatalogo.length === 0}
                    onClick={() => void onAgregar()}
                    className={btnPrincipal}
                  >
                    Agregar
                  </button>
                </div>
              </section>
            </>
          ) : null}
        </>
        )}

        {error ? (
          <p role="alert" className={bannerError}>
            {error}
          </p>
        ) : null}

        {busy && !loading ? (
          <p className="text-[13px] text-salvia" role="status">
            Actualizando…
          </p>
        ) : null}
      </div>
    </aside>
  </>
  );
}