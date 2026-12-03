"use client";

import { ComboFotoAdmin } from "@/components/combos/ComboFotoAdmin";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import {
  badgeBase,
  bannerError,
  btnContorno,
  btnNaranja,
  btnPeligro,
  btnPrincipal,
  etiqueta,
  inputHoja,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { SwitchHojaLenta } from "@/components/hoja-lenta/SwitchHojaLenta";
import { selectClassName } from "@/components/catalogos/selects/selectStyles";
import {
  descuentoComboPorNumProductos,
  formatoMoneda,
  precioComboConDescuento,
} from "@/lib/comboDescuento";
import {
  actualizarCantidad,
  actualizarComboProducto,
  actualizarPrecioCombo,
  agregarComponente,
  crearComboProducto,
  listarCombosAdministracion,
  listarComponentes,
  listarComponentesDeTodosLosCombos,
  listarProductosParaComponente,
  mensajeError,
  quitarComponente,
  type ComboComponente,
} from "@/lib/combos";
import { disponibilidadCombo } from "@/lib/combos/disponibilidad";
import type { ProductoCatalogo } from "@/lib/catalogo/productos";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useCallback, useEffect, useMemo, useState } from "react";

type PanelModo = { tipo: "nuevo" } | { tipo: "editar"; comboId: string };

function cantidadTexto(cantidad: number): string {
  return Number.isInteger(cantidad) ? String(cantidad) : String(cantidad);
}

function lineaComponente(fila: ComboComponente): string {
  const nombre = fila.productos?.nombre ?? "Producto";
  const cantidad = cantidadTexto(fila.cantidad);
  return `${cantidad}× ${nombre}`;
}

export function CombosPagina() {
  const [combos, setCombos] = useState<ProductoCatalogo[]>([]);
  const [componentesPorCombo, setComponentesPorCombo] = useState<
    Map<string, ComboComponente[]>
  >(new Map());
  const [existencias, setExistencias] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [panel, setPanel] = useState<PanelModo | null>(null);
  const [nombrePanel, setNombrePanel] = useState("");
  const [componentesPanel, setComponentesPanel] = useState<ComboComponente[]>([]);
  const [productosComponente, setProductosComponente] = useState<
    { id: string; nombre: string }[]
  >([]);
  const [productoId, setProductoId] = useState("");
  const [cantidadNueva, setCantidadNueva] = useState("1");

  const combosActivos = combos.filter((c) => c.activo).length;

  const recargarGrid = useCallback(async () => {
    setError(null);
    const supabase = getSupabaseBrowser();

    const [combosRes, componentesRes, existenciasRes] = await Promise.all([
      listarCombosAdministracion(),
      listarComponentesDeTodosLosCombos(),
      supabase
        ? supabase.from("existencias").select("producto_id, cantidad")
        : Promise.resolve({
            data: [] as { producto_id: string; cantidad: number | string }[],
            error: null,
          }),
    ]);

    if (combosRes.error) {
      setError(mensajeError(combosRes.error));
      setCombos([]);
    } else {
      setCombos(combosRes.data ?? []);
    }

    if (componentesRes.error) {
      setError((prev) => prev ?? mensajeError(componentesRes.error!));
      setComponentesPorCombo(new Map());
    } else {
      const mapa = new Map<string, ComboComponente[]>();
      for (const fila of componentesRes.data ?? []) {
        const { combo_id, ...rest } = fila;
        const lista = mapa.get(combo_id) ?? [];
        lista.push(rest);
        mapa.set(combo_id, lista);
      }
      setComponentesPorCombo(mapa);
    }

    if (existenciasRes.error) {
      setError((prev) => prev ?? existenciasRes.error.message);
      setExistencias(new Map());
    } else {
      setExistencias(
        new Map(
          (existenciasRes.data ?? []).map((f) => [
            f.producto_id,
            Number(f.cantidad),
          ]),
        ),
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    // Carga inicial del grid (patrón admin / catálogo).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch remoto al montar
    void recargarGrid();
  }, [recargarGrid]);

  const cargarPanel = useCallback(async (comboId: string) => {
    setBusy(true);
    setError(null);
    const [compRes, prodRes] = await Promise.all([
      listarComponentes(comboId),
      listarProductosParaComponente(comboId),
    ]);
    setBusy(false);

    if (compRes.error) {
      setError(mensajeError(compRes.error));
      setComponentesPanel([]);
    } else {
      setComponentesPanel(compRes.data ?? []);
    }

    if (prodRes.error) {
      setError((prev) => prev ?? mensajeError(prodRes.error!));
      setProductosComponente([]);
    } else {
      const lista = (prodRes.data ?? []).map((p) => ({ id: p.id, nombre: p.nombre }));
      setProductosComponente(lista);
      setProductoId((prev) =>
        lista.some((p) => p.id === prev) ? prev : (lista[0]?.id ?? ""),
      );
    }
  }, []);

  function abrirNuevo() {
    setPanel({ tipo: "nuevo" });
    setNombrePanel("");
    setComponentesPanel([]);
    setProductosComponente([]);
    setProductoId("");
    setCantidadNueva("1");
    setError(null);
  }

  function abrirEditar(combo: ProductoCatalogo) {
    setPanel({ tipo: "editar", comboId: combo.id });
    setNombrePanel(combo.nombre);
    setError(null);
    void cargarPanel(combo.id);
  }

  function cerrarPanel() {
    setPanel(null);
    setComponentesPanel([]);
    setProductosComponente([]);
  }

  async function onToggleActivo(combo: ProductoCatalogo) {
    setBusy(true);
    const { error: submitError } = await actualizarComboProducto(combo.id, {
      activo: !combo.activo,
    });
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    await recargarGrid();
  }

  async function onGuardarNombrePanel() {
    if (!panel) return;
    setBusy(true);
    setError(null);

    if (panel.tipo === "nuevo") {
      const { data, error: submitError } = await crearComboProducto(nombrePanel);
      setBusy(false);
      if (submitError) {
        setError(mensajeError(submitError));
        return;
      }
      if (!data) return;
      setPanel({ tipo: "editar", comboId: data.id });
      await recargarGrid();
      await cargarPanel(data.id);
      return;
    }

    const { error: submitError } = await actualizarComboProducto(panel.comboId, {
      nombre: nombrePanel,
    });
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    await recargarGrid();
    await cargarPanel(panel.comboId);
  }

  const comboIdPanel = panel?.tipo === "editar" ? panel.comboId : null;

  const calculoPanel = useMemo(() => {
    const numProductos = componentesPanel.length;
    return precioComboConDescuento(
      numProductos,
      componentesPanel.map((fila) => ({
        cantidad: fila.cantidad,
        precioUnitario: fila.productos?.precio ?? null,
      })),
    );
  }, [componentesPanel]);

  const descuentoPanel = descuentoComboPorNumProductos(componentesPanel.length);

  async function onAgregarComponente() {
    if (!comboIdPanel || !productoId) return;
    const cantidad = Number.parseFloat(cantidadNueva.replace(",", "."));
    setBusy(true);
    setError(null);
    const { error: submitError } = await agregarComponente({
      comboId: comboIdPanel,
      productoId,
      cantidad,
    });
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    setCantidadNueva("1");
    await cargarPanel(comboIdPanel);
    await recargarGrid();
  }

  async function onQuitarComponente(id: string) {
    if (!comboIdPanel) return;
    setBusy(true);
    setError(null);
    const { error: submitError } = await quitarComponente(id);
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    await cargarPanel(comboIdPanel);
    await recargarGrid();
  }

  async function onCambiarCantidad(id: string, valor: string) {
    if (!comboIdPanel) return;
    const cantidad = Number.parseFloat(valor.replace(",", "."));
    setBusy(true);
    setError(null);
    const { error: submitError } = await actualizarCantidad(id, cantidad);
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    await cargarPanel(comboIdPanel);
    await recargarGrid();
  }

  async function onAplicarPrecioCatalogo() {
    if (!comboIdPanel || !calculoPanel) return;
    setBusy(true);
    setError(null);
    const precio = Math.round(calculoPanel.total * 100) / 100;
    const { error: submitError } = await actualizarPrecioCombo(comboIdPanel, precio);
    setBusy(false);
    if (submitError) {
      setError(mensajeError(submitError));
      return;
    }
    await recargarGrid();
  }

  return (
  <>
    <PageShell
      eyebrow="Catálogo"
      title={
        <>
          Combos <i className="text-lima not-italic">de la casa</i>
        </>
      }
      stats={
        <div className="flex items-start gap-2">
          <span className="font-serif text-[64px] leading-[.8] text-crema md:text-[72px]">
            {String(combosActivos).padStart(2, "0")}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[.12em] leading-[1.4] text-crema">
            Combos
            <br />
            activos
          </span>
        </div>
      }
      actions={
        <button type="button" className={btnNaranja} onClick={abrirNuevo}>
          Nuevo combo
        </button>
      }
    >
      {error && !panel ? (
        <p role="alert" className={bannerError}>
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-[13px] text-salvia" role="status">
          Cargando combos…
        </p>
      ) : combos.length === 0 ? (
        <SeccionVaciaCombos onNuevo={abrirNuevo} />
      ) : (
        <ul className="grid grid-cols-1 gap-[18px] md:grid-cols-2 lg:grid-cols-3">
          {combos.map((combo) => {
            const componentes = componentesPorCombo.get(combo.id) ?? [];
            const descuentoPct = descuentoComboPorNumProductos(componentes.length);
            const calculo = precioComboConDescuento(
              componentes.length,
              componentes.map((fila) => ({
                cantidad: fila.cantidad,
                precioUnitario: fila.productos?.precio ?? null,
              })),
            );
            const disp = disponibilidadCombo(
              componentes.map((c) => ({
                producto_id: c.producto_id,
                cantidad: c.cantidad,
                nombre: c.productos?.nombre ?? "Producto",
              })),
              existencias,
            );

            return (
              <li
                key={combo.id}
                className={`${tarjetaClara} gap-4 ${!combo.activo ? "opacity-50" : ""}`}
              >
                <ComboFotoAdmin
                  key={`${combo.id}-${combo.nombre}`}
                  nombre={combo.nombre}
                  descuentoPct={descuentoPct}
                />
                <div className="flex flex-col gap-2">
                  <h2 className="font-serif text-[26px] leading-tight text-tinta">
                    {combo.nombre}
                  </h2>
                  {componentes.length === 0 ? (
                    <p className="text-[13px] text-salvia">Sin componentes aún.</p>
                  ) : (
                    <ul className="flex flex-col gap-1 text-[13px] text-salvia">
                      {componentes.map((fila) => (
                        <li key={fila.id}>{lineaComponente(fila)}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-baseline gap-2 pt-1">
                    {calculo ? (
                      <>
                        <span className="text-[15px] text-salvia line-through">
                          {formatoMoneda(calculo.subtotal)}
                        </span>
                        <span className="font-serif text-[28px] leading-none text-bosque">
                          {formatoMoneda(calculo.total)}
                        </span>
                      </>
                    ) : combo.precio != null ? (
                      <span className="font-serif text-[28px] leading-none text-bosque">
                        {formatoMoneda(combo.precio)}
                      </span>
                    ) : (
                      <span className="text-[13px] text-salvia">
                        Precio pendiente
                      </span>
                    )}
                  </div>
                  <p className="flex items-center gap-2 text-[13px]">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        disp.tono === "ok"
                          ? "bg-existencia-ok"
                          : "bg-naranja-texto ring-2 ring-naranja-suave"
                      }`}
                      aria-hidden
                    />
                    <span
                      className={
                        disp.tono === "agotado"
                          ? "font-bold text-naranja-texto"
                          : "text-tinta"
                      }
                    >
                      {disp.texto}
                    </span>
                  </p>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-borde-suave pt-3">
                  <div className="flex items-center gap-2">
                    <SwitchHojaLenta
                      pressed={combo.activo}
                      disabled={busy}
                      onClick={() => void onToggleActivo(combo)}
                      aria-label={`Combo ${combo.nombre} activo`}
                    />
                    <span className="text-[13px] text-salvia">Activo</span>
                  </div>
                  <button
                    type="button"
                    className={btnContorno}
                    onClick={() => abrirEditar(combo)}
                  >
                    Editar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>

    {panel ? (
      <>
        <button
          type="button"
          className="fixed inset-0 z-40 bg-tinta/20"
          aria-label="Cerrar panel"
          onClick={cerrarPanel}
        />
        <aside
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[28rem] flex-col border-l border-borde bg-white shadow-none"
          aria-labelledby="panel-combo-titulo"
        >
          <header className="flex items-start justify-between gap-3 border-b border-borde-suave px-5 py-4">
            <div>
              <p className={etiqueta}>Catálogo</p>
              <h2
                id="panel-combo-titulo"
                className="mt-1 font-serif text-[26px] leading-tight text-tinta"
              >
                {panel.tipo === "nuevo" ? "Nuevo combo" : "Editar combo"}
              </h2>
            </div>
            <button type="button" className={btnContorno} onClick={cerrarPanel}>
              Cerrar
            </button>
          </header>

          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
            {error ? (
              <p role="alert" className={bannerError}>
                {error}
              </p>
            ) : null}

            <label className="flex flex-col gap-2">
              <span className={etiqueta}>Nombre</span>
              <input
                value={nombrePanel}
                onChange={(e) => setNombrePanel(e.target.value)}
                className={inputHoja}
                disabled={busy}
              />
            </label>

            <button
              type="button"
              className={btnPrincipal}
              disabled={busy || !nombrePanel.trim()}
              onClick={() => void onGuardarNombrePanel()}
            >
              {panel.tipo === "nuevo" ? "Crear combo" : "Guardar nombre"}
            </button>

            <SeccionFotoCombo nombre={nombrePanel} descuentoPct={descuentoPanel} />

            {comboIdPanel ? (
              <>
                <section className="flex flex-col gap-3">
                  <h3 className={etiqueta}>Componentes</h3>
                  {componentesPanel.length === 0 ? (
                    <p className="text-[13px] text-salvia">
                      Agrega productos del catálogo.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {componentesPanel.map((fila) => (
                        <li
                          key={fila.id}
                          className="flex flex-wrap items-center gap-2 rounded-[22px] border border-borde-suave bg-hover px-3 py-2"
                        >
                          <span className="min-w-0 flex-1 text-[14px] text-tinta">
                            {lineaComponente(fila)}
                          </span>
                          <label className="sr-only" htmlFor={`cant-${fila.id}`}>
                            Cantidad
                          </label>
                          <input
                            id={`cant-${fila.id}`}
                            type="text"
                            inputMode="decimal"
                            defaultValue={String(fila.cantidad)}
                            key={`${fila.id}-${fila.cantidad}`}
                            onBlur={(e) =>
                              void onCambiarCantidad(fila.id, e.target.value)
                            }
                            className="h-[46px] w-20 rounded-full border border-borde bg-crema px-3 text-center text-[15px]"
                            disabled={busy}
                          />
                          <button
                            type="button"
                            className={btnPeligro}
                            disabled={busy}
                            onClick={() => void onQuitarComponente(fila.id)}
                          >
                            Quitar
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="flex flex-col gap-3 border-t border-dashed border-borde pt-4">
                  <h3 className={etiqueta}>Agregar producto</h3>
                  {productosComponente.length === 0 ? (
                    <p className="text-[13px] text-salvia">
                      No hay más productos disponibles.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <select
                        value={productoId}
                        onChange={(e) => setProductoId(e.target.value)}
                        className={selectClassName}
                        disabled={busy}
                      >
                        {productosComponente.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="flex flex-col gap-2">
                          <span className={etiqueta}>Cantidad</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={cantidadNueva}
                            onChange={(e) => setCantidadNueva(e.target.value)}
                            className="h-[46px] w-24 rounded-full border border-borde bg-crema px-3 text-center text-[15px]"
                            disabled={busy}
                          />
                        </label>
                        <button
                          type="button"
                          className={btnPrincipal}
                          disabled={busy || !productoId}
                          onClick={() => void onAgregarComponente()}
                        >
                          Agregar
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                <section className="mt-auto rounded-[28px] border border-borde bg-crema p-4">
                  <h3 className={etiqueta}>Precio en vivo</h3>
                  {calculoPanel ? (
                    <VistaPrecioPanel
                      calculo={calculoPanel}
                      onAplicar={() => void onAplicarPrecioCatalogo()}
                      busy={busy}
                    />
                  ) : (
                    <p className="mt-2 text-[13px] text-salvia">
                      Asigna precio a los productos componentes para calcular el
                      total.
                    </p>
                  )}
                </section>
              </>
            ) : (
              <p className="text-[13px] text-salvia">
                Guarda el nombre para armar componentes y ver el precio.
              </p>
            )}
          </div>
        </aside>
      </>
    ) : null}
  </>
  );
}

function SeccionFotoCombo({
  nombre,
  descuentoPct,
}: {
  nombre: string;
  descuentoPct: number;
}) {
  return (
    <section>
      <h3 className={`${etiqueta} mb-2`}>Foto</h3>
      <ComboFotoAdmin
        key={nombre.trim() || "nuevo"}
        nombre={nombre}
        descuentoPct={descuentoPct}
      />
      <p className="mt-2 text-[13px] text-salvia">
        La imagen usa el nombre del combo en{" "}
        <span className="text-tinta">/combos/fotos/</span> o la portada SVG.
      </p>
    </section>
  );
}

function VistaPrecioPanel({
  calculo,
  onAplicar,
  busy,
}: {
  calculo: NonNullable<ReturnType<typeof precioComboConDescuento>>;
  onAplicar: () => void;
  busy: boolean;
}) {
  return (
    <div className="mt-3 flex flex-col gap-2 text-[15px]">
      <p>
        Suma componentes:{" "}
        <span className="font-serif text-[22px] text-bosque">
          {formatoMoneda(calculo.subtotal)}
        </span>
      </p>
      <p className="text-salvia">
        Descuento:{" "}
        <span className={`${badgeBase} bg-lima text-bosque`}>
          −{calculo.descuentoPct} %
        </span>
      </p>
      <p>
        Precio final:{" "}
        <span className="font-serif text-[28px] leading-none text-bosque">
          {formatoMoneda(calculo.total)}
        </span>
      </p>
      <button
        type="button"
        className={btnPrincipal}
        disabled={busy}
        onClick={onAplicar}
      >
        Guardar precio en catálogo
      </button>
    </div>
  );
}

function SeccionVaciaCombos({ onNuevo }: { onNuevo: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-[22px] border-2 border-dashed border-borde px-6 py-16 text-center">
      <p className="font-serif text-[28px] italic text-salvia">Sin combos</p>
      <p className="max-w-sm text-[13px] text-salvia">
        Crea un combo con productos del catálogo y el descuento se calcula solo
        según cuántos incluye.
      </p>
      <button type="button" className={btnNaranja} onClick={onNuevo}>
        Nuevo combo
      </button>
    </div>
  );
}