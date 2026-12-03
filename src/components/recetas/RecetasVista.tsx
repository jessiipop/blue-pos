"use client";

import { RecetasPanel } from "@/components/recetas/RecetasPanel";
import {
  badgeBase,
  btnPrincipal,
  chipBosqueOn,
  chipBase,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { formatoMoneda } from "@/lib/comboDescuento";
import {
  lineaInsumoReceta,
  listarTarjetasRecetas,
  mensajeError,
  type ProductoResumen,
  type TarjetaRecetaResumen,
} from "@/lib/recetas";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type FiltroReceta = "todas" | "con" | "sin";

function iniciales(nombre: string) {
  const p = nombre.trim().split(/\s+/).slice(0, 2);
  return p.map((x) => x[0]?.toLowerCase() ?? "").join("") || "hl";
}

const chipInactivo = `${chipBase} border border-borde bg-white text-tinta`;
const badgeSinReceta = `${badgeBase} bg-naranja-suave text-naranja-texto`;

export function RecetasVista() {
  const [tarjetas, setTarjetas] = useState<TarjetaRecetaResumen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroReceta>("todas");
  const [productoPanel, setProductoPanel] = useState<ProductoResumen | null>(null);
  const [abrirCrear, setAbrirCrear] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    const res = await listarTarjetasRecetas();
    setLoading(false);
    if (res.error) {
      setError(mensajeError(res.error));
      setTarjetas([]);
      return;
    }
    setTarjetas(res.data ?? []);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    if (filtro === "con") {
      return tarjetas.filter((t) => t.receta != null);
    }
    if (filtro === "sin") {
      return tarjetas.filter((t) => t.receta == null);
    }
    return tarjetas;
  }, [filtro, tarjetas]);

  const conteo = useMemo(
    () => ({
      todas: tarjetas.length,
      con: tarjetas.filter((t) => t.receta != null).length,
      sin: tarjetas.filter((t) => t.receta == null).length,
    }),
    [tarjetas],
  );

  function abrirPanel(producto: ProductoResumen, crear = false) {
    setProductoPanel(producto);
    setAbrirCrear(crear);
  }

  function cerrarPanel() {
    setProductoPanel(null);
    setAbrirCrear(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filtrar recetas"
      >
        {(
          [
            ["todas", "Todas", conteo.todas],
            ["con", "Con receta", conteo.con],
            ["sin", "Sin receta", conteo.sin],
          ] as const
        ).map(([id, etiqueta, n]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filtro === id}
            onClick={() => setFiltro(id)}
            className={filtro === id ? chipBosqueOn : chipInactivo}
          >
            {etiqueta}
            <span className="ml-1.5 font-serif text-[18px] font-normal italic">
              {n}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-[15px] text-salvia" role="status">
          Cargando recetas…
        </p>
      ) : tarjetas.length === 0 ? (
        <div className="rounded-[28px] border-2 border-dashed border-borde px-6 py-12 text-center">
          <p className="font-serif text-[28px] italic text-salvia">
            Sin preparados
          </p>
          <p className="mt-2 text-[13px] text-salvia">
            Crea en el{" "}
            <Link href="/catalogos?tipo=preparado" className="font-semibold text-bosque underline">
              catálogo de productos
            </Link>{" "}
            artículos tipo preparado y vuelve aquí.
          </p>
        </div>
      ) : visibles.length === 0 ? (
        <p className="text-[15px] text-salvia">Ninguna receta coincide con el filtro.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibles.map((tarjeta) => {
            const { producto, receta, lineas, costoEstimado } = tarjeta;
            const sinReceta = receta == null;

            return (
              <li key={producto.id}>
                <article
                  className={`${tarjetaClara} h-full cursor-pointer text-left transition-colors hover:bg-hover`}
                >
                  <button
                    type="button"
                    className="flex h-full w-full flex-col gap-3 text-left"
                    onClick={() => abrirPanel(producto, false)}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-lima font-serif text-[22px] italic text-bosque"
                        aria-hidden
                      >
                        {iniciales(producto.nombre)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-medium text-tinta">{producto.nombre}</h3>
                          {sinReceta ? (
                            <span className={badgeSinReceta}>Sin receta</span>
                          ) : null}
                        </div>
                        {producto.precio != null ? (
                          <p className="mt-1 font-serif text-[22px] text-bosque">
                            {formatoMoneda(producto.precio)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {receta && lineas.length > 0 ? (
                      <ul className="flex flex-col gap-1 border-t border-borde-suave pt-3 text-[13px] text-salvia">
                        {lineas.map((fila) => (
                          <li key={fila.id}>{lineaInsumoReceta(fila)}</li>
                        ))}
                      </ul>
                    ) : receta ? (
                      <p className="border-t border-borde-suave pt-3 text-[13px] text-salvia">
                        Sin insumos todavía.
                      </p>
                    ) : (
                      <p className="border-t border-borde-suave pt-3 text-[13px] text-salvia">
                        Agrega la fórmula de esta bebida o platillo.
                      </p>
                    )}

                    {costoEstimado != null ? (
                      <p className="text-[13px] font-medium text-tinta">
                        Costo estimado:{" "}
                        <span className="font-serif text-bosque">
                          {formatoMoneda(costoEstimado)}
                        </span>
                      </p>
                    ) : null}
                  </button>

                  {sinReceta ? (
                    <button
                      type="button"
                      className={`${btnPrincipal} w-full`}
                      onClick={(e) => {
                        e.stopPropagation();
                        abrirPanel(producto, true);
                      }}
                    >
                      Crear receta
                    </button>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <p
          role="alert"
          className="rounded-full border border-naranja-suave bg-naranja-suave px-5 py-3 text-[13px] text-naranja-texto"
        >
          {error}
        </p>
      ) : null}

      {productoPanel ? (
        <RecetasPanel
          producto={productoPanel}
          abrirCrear={abrirCrear}
          onClose={cerrarPanel}
          onActualizado={() => void cargar()}
        />
      ) : null}
    </div>
  );
}