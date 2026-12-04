"use client";

import { ArticuloPresentacionVisual } from "@/components/ventas/ArticuloPresentacionVisual";
import {
  badgeBase,
  chipBase,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { useCarritoMostrador } from "@/context/CarritoMostradorContext";
import { formatoMoneda } from "@/lib/domicilio/formato";
import type {
  ProductoCatalogoMostrador,
  TabFiltroTipoMostrador,
} from "@/lib/mostrador/tipos";
import { useMemo, useState } from "react";

function esCombo(tipo: string): boolean {
  return tipo === "combo";
}

type Props = {
  productos: ProductoCatalogoMostrador[];
  cargando: boolean;
  error: string | null;
};

export function MenuMostrador({ productos, cargando, error }: Props) {
  const { agregar } = useCarritoMostrador();
  const [categoriaActiva, setCategoriaActiva] = useState<string>("todas");
  const [tabTipo, setTabTipo] = useState<TabFiltroTipoMostrador>("todos");

  const categorias = useMemo(() => {
    const nombres = new Set<string>();
    for (const p of productos) {
      nombres.add(p.categoriaNombre);
    }
    return ["todas", ...Array.from(nombres).sort((a, b) => a.localeCompare(b, "es"))];
  }, [productos]);

  const filtrados = useMemo(() => {
    return productos.filter((p) => {
      if (categoriaActiva !== "todas" && p.categoriaNombre !== categoriaActiva) {
        return false;
      }
      if (tabTipo === "combos" && !esCombo(p.tipo)) return false;
      if (tabTipo === "bebidas" && (esCombo(p.tipo) || p.tipo !== "preparado")) {
        return false;
      }
      if (tabTipo === "productos" && (esCombo(p.tipo) || p.tipo !== "directo")) {
        return false;
      }
      return true;
    });
  }, [productos, categoriaActiva, tabTipo]);

  const chipCategoria = (id: string, label: string) => {
    const activo = categoriaActiva === id;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={activo}
        onClick={() => setCategoriaActiva(id)}
        className={
          activo
            ? `${chipBase} shrink-0 bg-lima text-bosque`
            : `${chipBase} shrink-0 border border-borde bg-white text-tinta`
        }
      >
        {label}
      </button>
    );
  };

  const chipTipo = (id: TabFiltroTipoMostrador, label: string) => {
    const activo = tabTipo === id;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={activo}
        onClick={() => setTabTipo(id)}
        className={
          activo
            ? `${chipBase} shrink-0 bg-bosque text-crema`
            : `${chipBase} shrink-0 border border-borde bg-white text-tinta`
        }
      >
        {label}
      </button>
    );
  };

  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 lg:overflow-hidden"
      aria-label="Menú"
    >
      <div className="shrink-0 space-y-2">
        <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
          {categorias.map((c) =>
            chipCategoria(c, c === "todas" ? "Todas" : c),
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {chipTipo("todos", "Todos")}
          {chipTipo("bebidas", "Bebidas")}
          {chipTipo("productos", "Productos")}
          {chipTipo("combos", "Combos")}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto lg:overscroll-contain">
        {cargando ? <p className="text-[15px] text-salvia">Cargando menú…</p> : null}
        {error ? (
          <p role="alert" className="text-[15px] text-naranja-texto">
            {error}
          </p>
        ) : null}

        {!cargando && !error && filtrados.length === 0 ? (
          <p className="text-[15px] text-salvia">No hay artículos con ese filtro.</p>
        ) : null}

        <div className="grid gap-3 pb-2 sm:grid-cols-2 xl:grid-cols-3">
        {filtrados.map((p) => {
          const combo = esCombo(p.tipo);
          const agotado = !p.disponible;
          return (
            <button
              key={p.id}
              type="button"
              disabled={agotado}
              onClick={() =>
                agregar({
                  productoId: p.id,
                  nombre: p.nombre,
                  precioUnitario: p.precio,
                  esCombo: combo,
                })
              }
              className={`${tarjetaClara} min-h-[44px] overflow-hidden p-0 text-left transition-opacity ${
                agotado ? "cursor-not-allowed opacity-50" : "hover:bg-hover"
              }`}
            >
              <div className="relative aspect-[5/3] w-full">
                <ArticuloPresentacionVisual
                  nombre={p.nombre}
                  esCombo={combo}
                  className="h-full"
                />
                {agotado ? (
                  <span
                    className={`${badgeBase} absolute top-2 right-2 bg-naranja-suave text-naranja-texto`}
                  >
                    Agotado
                  </span>
                ) : null}
              </div>
              <div className="flex items-end justify-between gap-2 p-4">
                <span className="font-serif text-[20px] leading-tight text-tinta">
                  {p.nombre}
                </span>
                <span className="shrink-0 font-serif text-[20px] text-bosque">
                  {formatoMoneda(p.precio)}
                </span>
              </div>
            </button>
          );
        })}
        </div>
      </div>
    </section>
  );
}