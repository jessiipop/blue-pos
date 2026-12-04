"use client";

import { useCarritoTienda } from "@/context/CarritoTiendaContext";
import { EnlaceCarritoTienda } from "@/components/tienda/EnlaceCarritoTienda";
import { ArticuloPresentacionVisual } from "@/components/ventas/ArticuloPresentacionVisual";
import { TiendaPageShell } from "@/components/tienda/TiendaPageShell";
import {
  badgeBase,
  btnLima,
  chipBase,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { formatoMoneda } from "@/lib/domicilio/formato";
import { TiendaCerradaPedidosEnLinea } from "@/components/tienda/TiendaCerradaPedidosEnLinea";
import { cargarCatalogoCliente } from "@/lib/tienda/cargarCatalogoCliente";
import { usePedidosEnLineaTienda } from "@/lib/tienda/usePedidosEnLineaTienda";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { ProductoCatalogoCliente } from "@/lib/tienda/tipos";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type TabFiltro = "todos" | "bebidas" | "productos" | "combos";

const FLASH_MS = 1000;

function esCombo(tipo: string): boolean {
  return tipo === "combo";
}

export function MenuTienda() {
  const supabase = getSupabaseBrowser();
  const { agregar } = useCarritoTienda();
  const { cargando: cargandoApertura, recibiendoPedidos, horarioTienda } =
    usePedidosEnLineaTienda();
  const [productos, setProductos] = useState<ProductoCatalogoCliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabFiltro>("todos");
  const [query, setQuery] = useState("");
  const [avisoCatalogo, setAvisoCatalogo] = useState<string | null>(null);
  const [flashProductoId, setFlashProductoId] = useState<string | null>(null);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimer.current !== null) {
        window.clearTimeout(flashTimer.current);
      }
    };
  }, []);

  const cargar = useCallback(async () => {
    if (!supabase) {
      setError("Faltan variables de Supabase.");
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    const resultado = await cargarCatalogoCliente(supabase);
    setAvisoCatalogo(resultado.aviso);
    if (resultado.error) {
      setError(resultado.error);
      setProductos([]);
    } else {
      setProductos(resultado.data);
    }
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    return productos.filter((p) => {
      if (tab === "combos" && !esCombo(p.tipo)) return false;
      if (tab === "bebidas" && (esCombo(p.tipo) || p.tipo !== "preparado")) {
        return false;
      }
      if (tab === "productos" && (esCombo(p.tipo) || p.tipo !== "directo")) {
        return false;
      }
      if (!q) return true;
      return `${p.nombre} ${p.codigo ?? ""}`.toLowerCase().includes(q);
    });
  }, [productos, query, tab]);

  function destacarAgregado(productoId: string) {
    setFlashProductoId(productoId);
    if (flashTimer.current !== null) {
      window.clearTimeout(flashTimer.current);
    }
    flashTimer.current = window.setTimeout(() => {
      setFlashProductoId((actual) => (actual === productoId ? null : actual));
      flashTimer.current = null;
    }, FLASH_MS);
  }

  const chip = (id: TabFiltro, label: string) => (
    <button
      key={id}
      type="button"
      aria-pressed={tab === id}
      onClick={() => setTab(id)}
      className={
        tab === id
          ? `${chipBase} bg-lima text-bosque`
          : `${chipBase} border border-borde bg-white text-tinta`
      }
    >
      {label}
    </button>
  );

  return (
    <TiendaPageShell
      title={
        <>
          Nuestro <i className="text-lima not-italic">menú</i>
        </>
      }
      actions={<EnlaceCarritoTienda variant="header" className="text-crema" />}
    >
      <div className="flex flex-col gap-6">
        {!cargandoApertura && !recibiendoPedidos ? (
          <TiendaCerradaPedidosEnLinea horarioTienda={horarioTienda} />
        ) : null}
        <div className="flex flex-col gap-3 rounded-[28px] border border-borde bg-bosque p-3.5 sm:rounded-full sm:flex-row sm:flex-wrap sm:items-center">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar…"
            className="h-[46px] w-full flex-1 rounded-full border border-borde bg-crema px-4 text-[15px]"
            aria-label="Buscar en el menú"
          />
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 sm:flex-wrap sm:overflow-visible">
            {chip("todos", "Todos")}
            {chip("bebidas", "Bebidas")}
            {chip("productos", "Productos")}
            {chip("combos", "Combos")}
          </div>
        </div>

        {cargando ? (
          <p className="text-[15px] text-salvia">Cargando menú…</p>
        ) : null}
        {error ? (
          <p role="alert" className="text-[15px] text-naranja-texto">
            {error}
          </p>
        ) : null}
        {avisoCatalogo ? (
          <p className="text-[14px] text-salvia">{avisoCatalogo}</p>
        ) : null}

        {!cargando && !error && filtrados.length === 0 ? (
          <p className="text-[15px] text-salvia">No hay artículos con ese filtro.</p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((p) => {
            const combo = esCombo(p.tipo);
            const agotado = !p.disponible;
            const flash = flashProductoId === p.id;
            return (
              <article
                key={p.id}
                className={`${tarjetaClara} overflow-hidden p-0 transition-shadow ${
                  agotado ? "opacity-50" : ""
                } ${flash ? "ring-2 ring-lima" : ""}`}
              >
                <div className="relative aspect-[4/3] w-full">
                  <ArticuloPresentacionVisual
                    nombre={p.nombre}
                    esCombo={combo}
                    className="h-full"
                  />
                  {agotado ? (
                    <span
                      className={`${badgeBase} absolute top-3 right-3 bg-naranja-suave text-naranja-texto`}
                    >
                      Agotado
                    </span>
                  ) : null}
                  {flash ? (
                    <span
                      role="status"
                      className={`${badgeBase} absolute bottom-3 left-3 bg-lima-suave text-bosque`}
                    >
                      Agregado
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-3 p-[18px]">
                  <h2 className="font-serif text-[22px] leading-tight text-tinta">
                    {p.nombre}
                  </h2>
                  <p className="font-serif text-[22px] text-bosque">
                    {formatoMoneda(p.precio)}
                  </p>
                  <button
                    type="button"
                    className={`${btnLima} w-full`}
                    onClick={() => {
                      agregar({
                        productoId: p.id,
                        nombre: p.nombre,
                        precioUnitario: p.precio,
                        esCombo: combo,
                      });
                      destacarAgregado(p.id);
                    }}
                  >
                    {agotado ? "Agregar (pocas existencias)" : "Agregar al carrito"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </TiendaPageShell>
  );
}