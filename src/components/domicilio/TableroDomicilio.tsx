"use client";

import { PanelDetalleDomicilio } from "@/components/domicilio/PanelDetalleDomicilio";
import { TarjetaPedidoDomicilio } from "@/components/domicilio/TarjetaPedidoDomicilio";
import { usePerfilRol } from "@/context/PerfilRolContext";
import { crearPedidoPruebaDomicilio } from "@/lib/domicilio/crearPedidoPrueba";
import type { ConfigDomicilio, EstadoPedidoDomicilio, PedidoDomicilioFila } from "@/lib/domicilio/tipos";
import { ROL_ADMINISTRADOR, ROL_MESERO } from "@/lib/roles";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const COLUMNAS: { id: EstadoPedidoDomicilio; titulo: string }[] = [
  { id: "pendiente", titulo: "Nuevos" },
  { id: "en_preparacion", titulo: "En preparación" },
  { id: "listo", titulo: "Listos" },
  { id: "en_camino", titulo: "En camino" },
];

const TITULO_BASE = "Blue POS 2.0 · Domicilio";

function inicioDelDiaIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function reproducirAlertaNuevoPedido() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.12;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
    void ctx.close();
  } catch {
    /* sin audio */
  }
}

export function TableroDomicilio({ session }: { session: Session }) {
  const supabase = getSupabaseBrowser()!;
  const { rol } = usePerfilRol();
  const esAdmin = rol === ROL_ADMINISTRADOR;

  const [pestaña, setPestaña] = useState<"tablero" | "terminados">("tablero");
  const [pedidos, setPedidos] = useState<PedidoDomicilioFila[]>([]);
  const [terminados, setTerminados] = useState<PedidoDomicilioFila[]>([]);
  const [config, setConfig] = useState<ConfigDomicilio | null>(null);
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [cambiandoRecibir, setCambiandoRecibir] = useState(false);
  const [creandoPrueba, setCreandoPrueba] = useState(false);

  const pendientesPrevios = useRef<number | null>(null);
  const alternarPagoPrueba = useRef(false);
  const puedeCrearPrueba = rol === ROL_MESERO || rol === ROL_ADMINISTRADOR;

  const pedidoSeleccionado =
    pedidos.find((p) => p.id === seleccionId) ??
    terminados.find((p) => p.id === seleccionId) ??
    null;

  const nuevosCount = pedidos.filter((p) => p.estado === "pendiente").length;

  const cargarConfig = useCallback(async () => {
    const { data, error: cfgError } = await supabase
      .from("config_domicilio")
      .select("recibiendo_pedidos, costo_envio, pedido_minimo, tiempo_base_min, codigos_postales")
      .eq("id", 1)
      .maybeSingle();

    if (cfgError) {
      setError(cfgError.message);
      return;
    }
    if (data) {
      setConfig({
        recibiendo_pedidos: data.recibiendo_pedidos,
        costo_envio: data.costo_envio == null ? null : Number(data.costo_envio),
        pedido_minimo: data.pedido_minimo == null ? null : Number(data.pedido_minimo),
        tiempo_base_min: data.tiempo_base_min,
        codigos_postales: data.codigos_postales ?? [],
      });
    }
  }, [supabase]);

  const cargarPedidos = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from("pedidos_domicilio")
      .select(
        `
        *,
        ventas:venta_id ( folio, estado )
      `,
      )
      .in("estado", ["pendiente", "en_preparacion", "listo", "en_camino"])
      .order("created_at", { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
      return;
    }

    const filas = (data ?? []).map((fila) => ({
      ...fila,
      paga_con: fila.paga_con == null ? null : Number(fila.paga_con),
      subtotal: fila.subtotal == null ? null : Number(fila.subtotal),
      costo_envio: fila.costo_envio == null ? null : Number(fila.costo_envio),
      total: fila.total == null ? null : Number(fila.total),
      ventas: Array.isArray(fila.ventas) ? fila.ventas[0] : fila.ventas,
    })) as PedidoDomicilioFila[];

    const pendientes = filas.filter((p) => p.estado === "pendiente").length;
    if (pendientesPrevios.current != null && pendientes > pendientesPrevios.current) {
      reproducirAlertaNuevoPedido();
    }
    pendientesPrevios.current = pendientes;
    setPedidos(filas);
  }, [supabase]);

  const cargarTerminados = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from("pedidos_domicilio")
      .select(
        `
        *,
        ventas:venta_id ( folio, estado )
      `,
      )
      .in("estado", ["entregado", "rechazado", "cancelado"])
      .gte("created_at", inicioDelDiaIso())
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      return;
    }

    setTerminados(
      (data ?? []).map((fila) => ({
        ...fila,
        paga_con: fila.paga_con == null ? null : Number(fila.paga_con),
        subtotal: fila.subtotal == null ? null : Number(fila.subtotal),
        costo_envio: fila.costo_envio == null ? null : Number(fila.costo_envio),
        total: fila.total == null ? null : Number(fila.total),
        ventas: Array.isArray(fila.ventas) ? fila.ventas[0] : fila.ventas,
      })) as PedidoDomicilioFila[],
    );
  }, [supabase]);

  const recargar = useCallback(async () => {
    setError(null);
    await Promise.all([cargarConfig(), cargarPedidos(), cargarTerminados()]);
    setCargando(false);
  }, [cargarConfig, cargarPedidos, cargarTerminados]);

  useEffect(() => {
    const t = window.setTimeout(() => void recargar(), 0);
    return () => window.clearTimeout(t);
  }, [recargar]);

  useEffect(() => {
    const canal = supabase
      .channel(`domicilio-${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos_domicilio" },
        () => {
          void cargarPedidos();
          void cargarTerminados();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [supabase, session.user.id, cargarPedidos, cargarTerminados]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title =
      nuevosCount > 0 ? `(${nuevosCount}) Nuevos pedidos · ${TITULO_BASE}` : TITULO_BASE;
    return () => {
      document.title = "Blue POS 2.0";
    };
  }, [nuevosCount]);

  async function toggleRecibiendo() {
    if (!esAdmin || !config) return;
    setCambiandoRecibir(true);
    setError(null);
    const siguiente = !config.recibiendo_pedidos;
    const { error: upError } = await supabase
      .from("config_domicilio")
      .update({ recibiendo_pedidos: siguiente })
      .eq("id", 1);

    setCambiandoRecibir(false);
    if (upError) {
      setError(upError.message);
      return;
    }
    setConfig({ ...config, recibiendo_pedidos: siguiente });
    setMensaje(siguiente ? "Recibiendo pedidos." : "Pausaste nuevos pedidos.");
  }

  function pedidosPorColumna(estado: EstadoPedidoDomicilio) {
    return pedidos.filter((p) => p.estado === estado);
  }

  async function crearPedidoPrueba() {
    setError(null);
    setMensaje(null);
    setCreandoPrueba(true);
    const efectivo = !alternarPagoPrueba.current;
    alternarPagoPrueba.current = !alternarPagoPrueba.current;
    try {
      const id = await crearPedidoPruebaDomicilio(supabase, config, efectivo);
      setMensaje(
        `Pedido de prueba creado (${efectivo ? "efectivo" : "tarjeta"}). Id: ${id.slice(0, 8)}…`,
      );
      await recargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear el pedido de prueba.");
    } finally {
      setCreandoPrueba(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="brand-hero-eyebrow text-sm font-semibold tracking-[0.14em] uppercase">
            Cocina y entrega
          </p>
          <h1 className="text-2xl font-semibold sm:text-3xl">Pedidos a domicilio</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {puedeCrearPrueba ? (
            <button
              type="button"
              disabled={creandoPrueba || cargando}
              onClick={() => void crearPedidoPrueba()}
              className="cine-btn-secondary border-dashed px-3 py-2 text-sm disabled:opacity-60"
              title="Genera un pedido aleatorio con la RPC crear_pedido_domicilio"
            >
              {creandoPrueba ? "Creando…" : "Crear pedido de prueba"}
            </button>
          ) : null}
          {esAdmin ? (
            <Link href="/domicilio/configuracion" className="cine-btn-secondary px-3 py-2 text-sm">
              Configuración
            </Link>
          ) : null}
          <label
            className={`cine-panel flex items-center gap-3 px-4 py-2 text-sm ${
              esAdmin ? "cursor-pointer" : "opacity-90"
            }`}
          >
            <span className="font-medium">Recibiendo pedidos</span>
            <input
              type="checkbox"
              checked={config?.recibiendo_pedidos ?? false}
              disabled={!esAdmin || cambiandoRecibir}
              onChange={() => void toggleRecibiendo()}
              className="h-4 w-4 accent-[var(--cine-cta)]"
            />
          </label>
        </div>
      </header>

      {error ? (
        <p role="alert" className="cine-banner-error px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p role="status" className="cine-banner-ok px-4 py-3 text-sm">
          {mensaje}
        </p>
      ) : null}

      <div
        role="tablist"
        className="flex gap-2 border-b border-line pb-1"
        aria-label="Vistas"
      >
        <button
          type="button"
          role="tab"
          aria-selected={pestaña === "tablero"}
          className={`rounded-t-lg px-4 py-2 text-sm font-semibold ${
            pestaña === "tablero"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted hover:text-foreground"
          }`}
          onClick={() => setPestaña("tablero")}
        >
          Tablero
          {nuevosCount > 0 ? (
            <span className="ml-2 rounded-full bg-[var(--cine-cta)] px-2 py-0.5 text-xs text-white">
              {nuevosCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pestaña === "terminados"}
          className={`rounded-t-lg px-4 py-2 text-sm font-semibold ${
            pestaña === "terminados"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted hover:text-foreground"
          }`}
          onClick={() => setPestaña("terminados")}
        >
          Terminados hoy
        </button>
      </div>

      {cargando ? (
        <p role="status" className="text-sm text-muted">
          Cargando pedidos…
        </p>
      ) : pestaña === "tablero" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNAS.map((col) => {
            const lista = pedidosPorColumna(col.id);
            return (
              <section key={col.id} className="cine-panel flex min-h-[12rem] flex-col p-3">
                <h2 className="mb-3 flex items-center justify-between text-sm font-semibold">
                  {col.titulo}
                  <span className="rounded-md bg-background px-2 py-0.5 text-xs text-muted">
                    {lista.length}
                  </span>
                </h2>
                <ul className="flex flex-1 flex-col gap-2">
                  {lista.map((p) => (
                    <li key={p.id}>
                      <TarjetaPedidoDomicilio
                        pedido={p}
                        tiempoBaseMin={config?.tiempo_base_min ?? 30}
                        seleccionado={p.id === seleccionId}
                        onSeleccionar={() =>
                          setSeleccionId((prev) => (prev === p.id ? null : p.id))
                        }
                      />
                    </li>
                  ))}
                  {lista.length === 0 ? (
                    <li className="py-6 text-center text-xs text-muted">Sin pedidos</li>
                  ) : null}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {terminados.map((p) => (
            <li key={p.id}>
              <TarjetaPedidoDomicilio
                pedido={p}
                tiempoBaseMin={config?.tiempo_base_min ?? 30}
                seleccionado={p.id === seleccionId}
                onSeleccionar={() =>
                  setSeleccionId((prev) => (prev === p.id ? null : p.id))
                }
              />
            </li>
          ))}
          {terminados.length === 0 ? (
            <li className="cine-panel col-span-full px-5 py-8 text-center text-sm text-muted">
              No hay pedidos terminados hoy.
            </li>
          ) : null}
        </ul>
      )}

      {pedidoSeleccionado ? (
        <PanelDetalleDomicilio
          pedido={pedidoSeleccionado}
          tiempoBaseMin={config?.tiempo_base_min ?? 30}
          onCerrar={() => setSeleccionId(null)}
          onActualizado={() => void recargar()}
          onError={setError}
          onMensaje={setMensaje}
        />
      ) : null}
    </div>
  );
}