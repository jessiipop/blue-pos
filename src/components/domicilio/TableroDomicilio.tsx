"use client";

import { ColumnaVaciaDomicilio } from "@/components/domicilio/ColumnaVaciaDomicilio";
import { TarjetaPedidoDomicilio } from "@/components/domicilio/TarjetaPedidoDomicilio";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import { usePerfilRol } from "@/context/PerfilRolContext";
import { crearPedidoPruebaDomicilio } from "@/lib/domicilio/crearPedidoPrueba";
import type { ConfigDomicilio, EstadoPedidoDomicilio, PedidoDomicilioFila } from "@/lib/domicilio/tipos";
import { ROL_ADMINISTRADOR, ROL_MESERO } from "@/lib/roles";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import {
  bannerError,
  bannerOk,
  btnContorno,
  btnContornoOscuro,
  chipBosqueOn,
  etiqueta,
} from "@/components/hoja-lenta/classes";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const chipTabInactiva =
  "min-h-[44px] rounded-full bg-transparent px-5 text-[14px] font-semibold text-crema";

function cifraDosDigitos(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

function CifraEncabezado({
  valor,
  etiquetaCifra,
  destacada = false,
}: {
  valor: number;
  etiquetaCifra: ReactNode;
  destacada?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <span
        className={`font-serif text-[64px] leading-[.8] md:text-[72px] ${
          destacada ? "text-lima" : "text-crema"
        }`}
      >
        {cifraDosDigitos(valor)}
      </span>
      <span className="text-[11px] font-semibold uppercase leading-[1.4] tracking-[.12em]">
        {etiquetaCifra}
      </span>
    </div>
  );
}

const COLUMNAS: { id: EstadoPedidoDomicilio; titulo: string }[] = [
  { id: "pendiente", titulo: "Nuevos" },
  { id: "en_preparacion", titulo: "En preparación" },
  { id: "listo", titulo: "Listos" },
  { id: "en_camino", titulo: "En camino" },
];

const TITULO_BASE = "hoja lenta · Domicilio";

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
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [cambiandoRecibir, setCambiandoRecibir] = useState(false);
  const [creandoPrueba, setCreandoPrueba] = useState(false);

  const pendientesPrevios = useRef<number | null>(null);
  const alternarPagoPrueba = useRef(false);
  const puedeCrearPrueba = rol === ROL_MESERO || rol === ROL_ADMINISTRADOR;

  const nuevosCount = pedidos.filter((p) => p.estado === "pendiente").length;
  const entregadosHoy = terminados.filter((p) => p.estado === "entregado").length;
  const tableroVacio = pedidos.length === 0;
  const esDev = process.env.NODE_ENV === "development";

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

  const recibiendo = config?.recibiendo_pedidos ?? false;

  const headerStats = (
    <>
      <CifraEncabezado valor={nuevosCount} etiquetaCifra="Nuevos" destacada />
      <CifraEncabezado
        valor={entregadosHoy}
        etiquetaCifra={
          <>
            Entregados
            <br />
            hoy
          </>
        }
      />
    </>
  );

  const headerActions = (
    <div className="flex flex-wrap items-center gap-4">
      {esAdmin ? (
        <Link
          href="/domicilio/configuracion"
          className={`${btnContornoOscuro} min-h-[48px] text-[14px]`}
        >
          Configuración
        </Link>
      ) : null}
      <button
        type="button"
        aria-pressed={recibiendo}
        disabled={!esAdmin || cambiandoRecibir || !config}
        onClick={() => void toggleRecibiendo()}
        className={`${btnContornoOscuro} min-h-[48px] gap-3 pl-[18px] pr-1.5 text-[14px] disabled:opacity-70`}
      >
        Recibiendo pedidos
        <span
          aria-hidden
          className={`flex h-[30px] w-[50px] items-center rounded-full p-[3px] ${
            recibiendo ? "justify-end bg-lima" : "justify-start bg-borde"
          }`}
        >
          <span
            className={`h-6 w-6 rounded-full ${recibiendo ? "bg-bosque" : "bg-white"}`}
          />
        </span>
      </button>
    </div>
  );

  return (
    <PageShell
      eyebrow="Cocina y entrega"
      title={
        <>
          Pedidos <i className="text-lima not-italic">en vivo</i>
        </>
      }
      stats={headerStats}
      actions={headerActions}
    >
      <div className="flex flex-col gap-6">
        {error ? (
          <p role="alert" className={bannerError}>
            {error}
          </p>
        ) : null}
        {mensaje ? (
          <p role="status" className={bannerOk}>
            {mensaje}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            className="inline-flex gap-1.5 self-start rounded-full bg-bosque p-1.5"
            aria-label="Vista"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pestaña === "tablero"}
              className={pestaña === "tablero" ? chipBosqueOn : chipTabInactiva}
              onClick={() => setPestaña("tablero")}
            >
              Tablero
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestaña === "terminados"}
              className={pestaña === "terminados" ? chipBosqueOn : chipTabInactiva}
              onClick={() => setPestaña("terminados")}
            >
              Terminados hoy
            </button>
          </div>
          {esDev && puedeCrearPrueba ? (
            <button
              type="button"
              disabled={creandoPrueba || cargando}
              onClick={() => void crearPedidoPrueba()}
              className={`${btnContorno} min-h-[44px] px-4 text-[14px]`}
              title="Genera un pedido aleatorio con la RPC crear_pedido_domicilio"
            >
              {creandoPrueba ? "Creando…" : "Pedido de prueba"}
            </button>
          ) : null}
        </div>

        {cargando ? (
          <p role="status" className="text-[15px] text-salvia">
            Cargando pedidos…
          </p>
        ) : pestaña === "tablero" ? (
          <>
            {tableroVacio ? (
              <article className="flex flex-col gap-3 rounded-[28px] bg-bosque p-[18px] text-crema">
                <h2 className="font-serif text-[40px] leading-tight">
                  Todo <i className="text-lima not-italic">tranquilo</i>
                </h2>
                <p className="text-[15px]">
                  Los pedidos nuevos aparecerán aquí y sonará una alerta.
                </p>
              </article>
            ) : null}
            <div className="grid grid-cols-1 items-start gap-[18px] sm:grid-cols-2 lg:grid-cols-4">
              {COLUMNAS.map((col) => {
                const lista = pedidosPorColumna(col.id);
                return (
                  <section
                    key={col.id}
                    aria-label={col.titulo}
                    className="flex flex-col gap-3"
                  >
                    <h2
                      className={`mx-1.5 flex items-baseline justify-between gap-2 ${etiqueta}`}
                    >
                      {col.titulo}
                      <span
                        className={`font-serif text-[34px] font-normal leading-none tracking-normal ${
                          col.id === "pendiente" ? "text-naranja" : "text-tinta"
                        }`}
                      >
                        {cifraDosDigitos(lista.length)}
                      </span>
                    </h2>
                    <ul className="flex flex-col gap-3">
                      {lista.map((p) => (
                        <li key={p.id}>
                          <TarjetaPedidoDomicilio
                            pedido={p}
                            tiempoBaseMin={config?.tiempo_base_min ?? 30}
                            onActualizado={() => void recargar()}
                          />
                        </li>
                      ))}
                      {lista.length === 0 ? (
                        <li>
                          <ColumnaVaciaDomicilio
                            columna={col.id}
                            pausado={col.id === "pendiente" && !recibiendo}
                            onReactivar={
                              esAdmin && col.id === "pendiente" && !recibiendo
                                ? () => void toggleRecibiendo()
                                : undefined
                            }
                            reactivando={cambiandoRecibir}
                          />
                        </li>
                      ) : null}
                    </ul>
                  </section>
                );
              })}
            </div>
          </>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {terminados.map((p) => (
              <li key={p.id}>
                <TarjetaPedidoDomicilio
                  pedido={p}
                  tiempoBaseMin={config?.tiempo_base_min ?? 30}
                  soloLectura
                />
              </li>
            ))}
            {terminados.length === 0 ? (
              <li className="col-span-full">
                <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-dashed border-borde px-4 py-6">
                  <p className="font-serif text-[22px] italic text-salvia">
                    Sin pedidos terminados hoy
                  </p>
                </div>
              </li>
            ) : null}
          </ul>
        )}
      </div>
    </PageShell>
  );
}