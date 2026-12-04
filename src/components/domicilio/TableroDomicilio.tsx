"use client";

import { ColumnaVaciaDomicilio } from "@/components/domicilio/ColumnaVaciaDomicilio";
import { TarjetaPedidoDomicilio } from "@/components/domicilio/TarjetaPedidoDomicilio";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import { usePerfilRol } from "@/context/PerfilRolContext";
import { pedidoVaEnColumna } from "@/lib/domicilio/columnaTablero";
import {
  cargarPedidosActivosTablero,
  cargarPedidosTerminadosTablero,
} from "@/lib/domicilio/cargarPedidosTablero";
import { crearPedidoPruebaDomicilio } from "@/lib/domicilio/crearPedidoPrueba";
import { folioDomicilioVisible } from "@/lib/domicilio/formato";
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

function CifraEncabezadoCompact({
  valor,
  etiquetaCifra,
  destacada = false,
}: {
  valor: number;
  etiquetaCifra: ReactNode;
  destacada?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`font-serif text-[36px] leading-none ${
          destacada ? "text-lima" : "text-crema"
        }`}
      >
        {cifraDosDigitos(valor)}
      </span>
      <span className="text-[11px] font-semibold uppercase tracking-[.12em]">
        {etiquetaCifra}
      </span>
    </div>
  );
}

const COLUMNAS: { id: EstadoPedidoDomicilio; titulo: string }[] = [
  { id: "pendiente", titulo: "Nuevos" },
  { id: "en_preparacion", titulo: "En preparación" },
  { id: "listo", titulo: "Listos" },
  { id: "en_camino", titulo: "Por entregar" },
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
  const [avisoTablero, setAvisoTablero] = useState<string | null>(null);
  const [cambiandoRecibir, setCambiandoRecibir] = useState(false);
  const [creandoPrueba, setCreandoPrueba] = useState(false);
  const [ultimoPedidoTarjetaId, setUltimoPedidoTarjetaId] = useState<string | null>(
    null,
  );

  const pendientesPrevios = useRef<number | null>(null);
  const puedeCrearPrueba = rol === ROL_MESERO || rol === ROL_ADMINISTRADOR;

  const nuevosCount = pedidos.filter((p) => p.estado === "pendiente").length;
  const entregadosHoy = terminados.filter((p) => p.estado === "entregado").length;
  const tableroVacio = pedidos.length === 0;
  const esDev = process.env.NODE_ENV === "development";

  const cargarConfig = useCallback(async () => {
    const { data, error: cfgError } = await supabase
      .from("config_domicilio")
      .select(
        "recibiendo_pedidos, horario_tienda_texto, costo_envio, pedido_minimo, tiempo_base_min, codigos_postales",
      )
      .eq("id", 1)
      .maybeSingle();

    if (cfgError) {
      setError(cfgError.message);
      return;
    }
    if (data) {
      setConfig({
        recibiendo_pedidos: data.recibiendo_pedidos,
        horario_tienda_texto:
          (data.horario_tienda_texto as string | null)?.trim() ||
          "de 9:00 a 21:00, todos los días",
        costo_envio: data.costo_envio == null ? null : Number(data.costo_envio),
        pedido_minimo: data.pedido_minimo == null ? null : Number(data.pedido_minimo),
        tiempo_base_min: data.tiempo_base_min,
        codigos_postales: data.codigos_postales ?? [],
      });
    }
  }, [supabase]);

  const cargarPedidos = useCallback(async () => {
    const resultado = await cargarPedidosActivosTablero(supabase);
    setAvisoTablero(resultado.aviso);
    if (resultado.error) {
      setError(resultado.error);
      return;
    }

    const filas = resultado.data;

    const pendientes = filas.filter((p) => p.estado === "pendiente").length;
    if (pendientesPrevios.current != null && pendientes > pendientesPrevios.current) {
      reproducirAlertaNuevoPedido();
    }
    pendientesPrevios.current = pendientes;
    setPedidos(filas);
  }, [supabase]);

  const cargarTerminados = useCallback(async () => {
    const resultado = await cargarPedidosTerminadosTablero(
      supabase,
      inicioDelDiaIso(),
    );
    if (resultado.error) {
      setError(resultado.error);
      return;
    }
    setTerminados(resultado.data);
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
    setMensaje(
      siguiente
        ? "La tienda en línea ya acepta pedidos."
        : "Pedidos en línea pausados. Los clientes verán que estamos cerrados por hoy.",
    );
  }

  function pedidosPorColumna(estado: EstadoPedidoDomicilio) {
    return pedidos.filter((p) => pedidoVaEnColumna(p, estado));
  }

  async function crearPedidoPrueba(recoger: boolean) {
    setError(null);
    setMensaje(null);
    setCreandoPrueba(true);
    try {
      const resultado = await crearPedidoPruebaDomicilio(supabase, config, recoger);
      setUltimoPedidoTarjetaId(
        resultado.metodoPago === "tarjeta" && process.env.NODE_ENV !== "development"
          ? resultado.id
          : null,
      );
      const etiqueta = recoger ? "recoger" : "a domicilio";
      const folio = folioDomicilioVisible(resultado.folio, resultado.ventaId);
      const pago =
        resultado.metodoPago === "tarjeta" ? " · tarjeta pagada (prueba)" : "";
      setMensaje(`Pedido de prueba ${etiqueta} creado: ${folio}${pago}`);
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
      <CifraEncabezadoCompact valor={nuevosCount} etiquetaCifra="Nuevos" destacada />
      <CifraEncabezadoCompact valor={entregadosHoy} etiquetaCifra="Entregados hoy" />
    </>
  );

  const headerActions = (
    <div className="flex flex-wrap items-center gap-4">
      {esAdmin ? (
        <Link
          href="/pedidos/configuracion"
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
        <span title="Activa o pausa pedidos en línea de la tienda (envío y recoger)">
          Pedidos en línea
        </span>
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
      layout="compact"
      title={
        <>
          Pedidos <i className="text-lima not-italic">en vivo</i>
        </>
      }
      stats={headerStats}
      actions={headerActions}
      mainClassName="min-h-0 gap-0"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {error ? (
          <p role="alert" className={`${bannerError} mb-3 shrink-0`}>
            {error}
          </p>
        ) : null}
        {avisoTablero ? (
          <p className="mb-3 shrink-0 text-[14px] text-salvia">{avisoTablero}</p>
        ) : null}
        {!cargando && pedidos.length === 0 && tableroVacio && (rol === ROL_MESERO || esAdmin) ? (
          <p className="mb-3 shrink-0 text-[14px] text-salvia">
            Si el pedido lo hiciste en la tienda con otra cuenta, inicia sesión aquí
            como <strong className="font-semibold text-tinta">mesero</strong> o{" "}
            <strong className="font-semibold text-tinta">administrador</strong> en{" "}
            <strong className="font-semibold text-tinta">pos.localhost</strong> (no con
            el rol cliente).
          </p>
        ) : null}
        {mensaje ? (
          <p role="status" className={`${bannerOk} mb-3 shrink-0`}>
            {mensaje}
          </p>
        ) : null}
        {esDev && ultimoPedidoTarjetaId ? (
          <p className="mb-3 shrink-0 text-[14px] text-salvia">
            Pedido con tarjeta sin pagar:{" "}
            <Link
              href={`/pedidos/pagar/${ultimoPedidoTarjetaId}`}
              className="font-semibold text-bosque underline"
            >
              abrir pago de prueba
            </Link>
          </p>
        ) : null}

        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            className="inline-flex gap-1.5 rounded-full bg-bosque p-1.5"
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
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={creandoPrueba || cargando}
                onClick={() => void crearPedidoPrueba(true)}
                className={`${btnContorno} min-h-[44px] px-4 text-[14px]`}
                title="Recoger en tienda, pago en mostrador (en_tienda)"
              >
                {creandoPrueba ? "Creando…" : "Pedido de prueba recoger"}
              </button>
              <button
                type="button"
                disabled={creandoPrueba || cargando}
                onClick={() => void crearPedidoPrueba(false)}
                className={`${btnContorno} min-h-[44px] px-4 text-[14px]`}
                title="Envío con tarjeta pendiente vía crear_pedido_cliente"
              >
                {creandoPrueba ? "Creando…" : "Pedido de prueba a domicilio"}
              </button>
            </div>
          ) : null}
        </div>

        {cargando ? (
          <p role="status" className="text-[15px] text-salvia">
            Cargando pedidos…
          </p>
        ) : pestaña === "tablero" ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:h-[calc(100vh-170px-22px-64px)] lg:grid-cols-4 lg:min-h-0">
            {COLUMNAS.map((col) => {
              const lista = pedidosPorColumna(col.id);
              return (
                <section
                  key={col.id}
                  aria-label={col.titulo}
                  className="flex min-h-0 flex-col gap-3 rounded-[28px] border border-borde-suave bg-white/55 p-3 lg:min-h-0"
                >
                  <h2
                    className={`mx-0.5 flex shrink-0 items-baseline justify-between gap-2 ${etiqueta}`}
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
                  <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
                    {lista.map((p) => (
                      <li key={p.id} className="shrink-0">
                        <TarjetaPedidoDomicilio
                          pedido={p}
                          tiempoBaseMin={config?.tiempo_base_min ?? 30}
                          onActualizado={() => void recargar()}
                        />
                      </li>
                    ))}
                    {lista.length === 0 ? (
                      <li className="flex min-h-[120px] flex-1 flex-col">
                        <ColumnaVaciaDomicilio
                          className="w-full"
                          columna={col.id}
                          tableroVacio={tableroVacio}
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
        ) : (
          <ul className="grid min-h-0 flex-1 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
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
                <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-[22px] border-2 border-dashed border-borde px-4 py-6">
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