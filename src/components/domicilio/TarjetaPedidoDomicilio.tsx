"use client";

import {
  badgePago,
  enlaceMaps,
  enlaceTel,
  enlaceWhatsApp,
  formatoHora,
  formatoMoneda,
  minutosTranscurridos,
} from "@/lib/domicilio/formato";
import type { LineaDetalle, PedidoDomicilioFila, PedidoEvento } from "@/lib/domicilio/tipos";
import {
  badgeBase,
  btnContornoOscuro,
  btnLima,
  btnPeligro,
  btnPrincipal,
  chipBosqueOff,
  chipBosqueOn,
  tarjetaClara,
  tarjetaOscura,
} from "@/components/hoja-lenta/classes";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useCallback, useEffect, useState, type ReactNode } from "react";

const MOTIVOS = ["Sin existencias", "Fuera de zona", "Cerrado", "Otro"] as const;
const TIEMPOS_MIN = [20, 30, 45, 60] as const;

type ModoAccion =
  | null
  | "aceptar"
  | "rechazar"
  | "enviar"
  | "entregar"
  | "cancelar";

type Props = {
  pedido: PedidoDomicilioFila;
  tiempoBaseMin: number;
  soloLectura?: boolean;
  onActualizado?: () => void;
};

function claseMinutos(elapsed: number, estimado: number): string {
  if (estimado <= 0) return "text-salvia";
  if (elapsed >= estimado) return "font-semibold text-naranja-texto";
  if (elapsed >= estimado * 0.8) return "font-semibold text-naranja-texto";
  return "text-salvia";
}

function claseBadge(variante: ReturnType<typeof badgePago>["variante"]): string {
  if (variante === "pagado") return `${badgeBase} bg-lima text-bosque`;
  if (variante === "tarjeta") return `${badgeBase} bg-crema text-salvia ring-1 ring-inset ring-borde`;
  return `${badgeBase} bg-naranja-suave text-naranja-texto`;
}

export function TarjetaPedidoDomicilio({
  pedido,
  tiempoBaseMin,
  soloLectura = false,
  onActualizado,
}: Props) {
  const supabase = getSupabaseBrowser()!;
  const folio = pedido.ventas?.folio ?? pedido.id.slice(0, 8);

  const [tick, setTick] = useState(0);
  const [lineas, setLineas] = useState<LineaDetalle[]>([]);
  const [componentesCombo, setComponentesCombo] = useState<
    Map<string, { nombre: string; cantidad: number }[]>
  >(new Map());
  const [eventos, setEventos] = useState<PedidoEvento[]>([]);
  const [cargandoLineas, setCargandoLineas] = useState(true);

  const [modo, setModo] = useState<ModoAccion>(null);
  const [expandido, setExpandido] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const [tiempoEstimado, setTiempoEstimado] = useState(tiempoBaseMin);
  const [motivoSeleccionado, setMotivoSeleccionado] = useState<string | null>(null);
  const [motivoOtro, setMotivoOtro] = useState("");
  const [repartidor, setRepartidor] = useState("");

  const desde =
    pedido.estado === "pendiente"
      ? pedido.created_at
      : pedido.aceptado_at ?? pedido.created_at;
  const estimado = pedido.tiempo_estimado_min ?? tiempoBaseMin;
  const minutos = minutosTranscurridos(desde);
  void tick;
  const pagoBadge = badgePago(pedido);

  const cambio =
    pedido.metodo_pago === "efectivo" &&
    pedido.paga_con != null &&
    pedido.total != null &&
    pedido.paga_con >= pedido.total
      ? pedido.paga_con - pedido.total
      : null;

  const accionesActivas = !soloLectura && modo === null;

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const cargarDetalle = useCallback(async () => {
    setCargandoLineas(true);
    const { data, error: lineasError } = await supabase
      .from("venta_lineas")
      .select("id, producto_id, cantidad, precio_unitario, notas, productos ( nombre, tipo )")
      .eq("venta_id", pedido.venta_id)
      .order("id");

    if (lineasError) {
      setErrorLocal(lineasError.message);
      setCargandoLineas(false);
      return;
    }

    const list = (data ?? []).map((l) => ({
      ...l,
      cantidad: Number(l.cantidad),
      precio_unitario: Number(l.precio_unitario),
      productos: Array.isArray(l.productos) ? l.productos[0] : l.productos,
    })) as LineaDetalle[];

    setLineas(list);

    const combos = list.filter((l) => l.productos?.tipo === "combo" && l.producto_id);
    const mapa = new Map<string, { nombre: string; cantidad: number }[]>();
    await Promise.all(
      combos.map(async (l) => {
        if (!l.producto_id) return;
        const { data: comp } = await supabase
          .from("combo_componentes")
          .select("cantidad, productos:producto_id ( nombre )")
          .eq("combo_id", l.producto_id);
        const filas =
          comp?.map((c) => {
            const raw = c.productos as { nombre?: string } | { nombre?: string }[] | null;
            const nombre = Array.isArray(raw) ? raw[0]?.nombre : raw?.nombre;
            return {
              nombre: nombre ?? "Componente",
              cantidad: Number(c.cantidad) * l.cantidad,
            };
          }) ?? [];
        mapa.set(l.id, filas);
      }),
    );
    setComponentesCombo(mapa);
    setCargandoLineas(false);
  }, [supabase, pedido.venta_id]);

  const cargarEventos = useCallback(async () => {
    if (!expandido) return;
    const { data, error: evError } = await supabase
      .from("pedido_domicilio_eventos")
      .select("id, estado_anterior, estado_nuevo, nota, created_at")
      .eq("pedido_id", pedido.id)
      .order("created_at", { ascending: true });
    if (!evError) setEventos(data ?? []);
  }, [supabase, pedido.id, expandido]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargarDetalle(), 0);
    return () => window.clearTimeout(t);
  }, [cargarDetalle]);

  useEffect(() => {
    if (!expandido) return;
    const t = window.setTimeout(() => void cargarEventos(), 0);
    return () => window.clearTimeout(t);
  }, [expandido, cargarEventos]);

  function cerrarModo() {
    setModo(null);
    setMotivoSeleccionado(null);
    setMotivoOtro("");
    setErrorLocal(null);
  }

  function abrirModo(m: ModoAccion) {
    setErrorLocal(null);
    setMotivoSeleccionado(null);
    setMotivoOtro("");
    if (m === "aceptar") setTiempoEstimado(tiempoBaseMin);
    if (m === "enviar") setRepartidor(pedido.repartidor ?? "");
    setModo(m);
  }

  async function llamarRpc(nombre: string, args: Record<string, unknown>) {
    setErrorLocal(null);
    setProcesando(true);
    const { error: rpcError } = await supabase.rpc(nombre, args);
    setProcesando(false);
    if (rpcError) {
      setErrorLocal(rpcError.message);
      return;
    }
    cerrarModo();
    onActualizado?.();
    if (expandido) void cargarEventos();
    await cargarDetalle();
  }

  const tel = enlaceTel(pedido.telefono);
  const wa = enlaceWhatsApp(pedido.telefono, `Hola, sobre el pedido ${folio}`);
  const maps = enlaceMaps(pedido);

  const motivoFinal =
    motivoSeleccionado === "Otro" ? motivoOtro.trim() : motivoSeleccionado?.trim() ?? "";

  const esNuevo = pedido.estado === "pendiente";
  const tarde = !esNuevo && minutos >= estimado;
  const shell = esNuevo
    ? `${tarjetaOscura} ring-4 ring-lima`
    : tarde
      ? `${tarjetaClara} border-2 border-naranja`
      : tarjetaClara;
  const secundario = esNuevo ? "text-salvia-oscuro" : "text-salvia";
  const secundarioXs = `text-xs ${secundario}`;

  return (
    <article className={`${shell} text-[15px]`}>
      {esNuevo ? (
        <span className={`${badgeBase} w-fit bg-lima text-bosque`}>
          Nuevo · {minutos} min
        </span>
      ) : tarde ? (
        <span className={`${badgeBase} bg-naranja text-white`}>Tarde</span>
      ) : null}
      <div className="flex items-start justify-between gap-2">
        <span className="font-serif text-[26px] leading-none">{folio}</span>
        <span className={`text-[13px] ${secundario}`}>{formatoHora(pedido.created_at)}</span>
      </div>

      <p className={`mt-1 text-xs ${claseMinutos(minutos, estimado)}`}>
        {minutos} min
        {pedido.tiempo_estimado_min ? (
          <span className={`font-normal ${secundario}`}>
            {" "}
            / {pedido.tiempo_estimado_min} min est.
          </span>
        ) : null}
      </p>

      <p className={`mt-1 truncate text-[13px] ${secundario}`}>
        {pedido.colonia ?? "Sin colonia"}
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-serif text-[26px] leading-none">{formatoMoneda(pedido.total ?? 0)}</span>
        <span
          className={`rounded-md px-2 py-0.5 text-xs font-semibold ${claseBadge(pagoBadge.variante)}`}
        >
          {pagoBadge.texto}
        </span>
      </div>

      <section className="mt-3 border-t border-line pt-2">
        {cargandoLineas ? (
          <p className={secundarioXs}>Cargando productos…</p>
        ) : lineas.length === 0 ? (
          <p className={secundarioXs}>Sin líneas</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {lineas.map((l) => (
              <li key={l.id}>
                <span className="font-medium">
                  {l.cantidad}× {l.productos?.nombre ?? "Producto"}
                </span>
                {l.notas ? <span className={`block ${secundario}`}>{l.notas}</span> : null}
                {componentesCombo.get(l.id)?.length ? (
                  <ul className={`mt-0.5 text-[13px] leading-snug ${secundario}`}>
                    {componentesCombo.get(l.id)!.map((c, i) => (
                      <li key={i}>
                        · {c.nombre} × {c.cantidad}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {pedido.notas ? (
        <p
          className={`mt-2 rounded-[14px] px-3 py-2 text-[13px] ${
            esNuevo ? "bg-bosque-3 text-crema" : "bg-lima-suave text-tinta"
          }`}
        >
          <span className="font-semibold">Notas: </span>
          {pedido.notas}
        </p>
      ) : null}

      {expandido ? (
        <section className="mt-3 space-y-3 border-t border-line pt-3 text-xs">
          <div>
            <p className="font-semibold">Contacto</p>
            <p className="mt-0.5">{pedido.nombre_contacto ?? "—"}</p>
            <p className={secundario}>{pedido.telefono}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tel ? (
                <a href={tel} className="cine-btn-secondary px-2 py-1 text-[0.7rem]">
                  Llamar
                </a>
              ) : null}
              {wa ? (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cine-btn-secondary px-2 py-1 text-[0.7rem]"
                >
                  WhatsApp
                </a>
              ) : null}
            </div>
          </div>
          <div>
            <p className="font-semibold">Dirección</p>
            <p className="mt-0.5">
              {[pedido.calle, pedido.numero, pedido.colonia, pedido.cp]
                .filter(Boolean)
                .join(", ")}
            </p>
            {pedido.referencias ? (
              <p className={secundario}>Ref: {pedido.referencias}</p>
            ) : null}
            <a
              href={maps}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block font-medium text-[var(--cine-cta)] underline"
            >
              Google Maps
            </a>
          </div>
          <div className="rounded-lg bg-background px-2 py-2">
            <p>Subtotal: {formatoMoneda(pedido.subtotal ?? 0)}</p>
            <p>Envío: {formatoMoneda(pedido.costo_envio ?? 0)}</p>
            <p className="mt-1 font-semibold">Total: {formatoMoneda(pedido.total ?? 0)}</p>
            {cambio != null ? (
              <p className={`mt-1 ${secundario}`}>
                Paga con {formatoMoneda(pedido.paga_con!)} · Cambio {formatoMoneda(cambio)}
              </p>
            ) : null}
          </div>
          <div>
            <p className="font-semibold">Historial</p>
            <ol className={`mt-1 space-y-0.5 ${secundario}`}>
              {eventos.map((e) => (
                <li key={e.id}>
                  {formatoHora(e.created_at)} —{" "}
                  {e.estado_anterior ? `${e.estado_anterior} → ` : ""}
                  {e.estado_nuevo}
                </li>
              ))}
              {eventos.length === 0 ? <li>Sin eventos</li> : null}
            </ol>
          </div>
        </section>
      ) : null}

      <button
        type="button"
        className="mt-2 text-xs font-medium text-[var(--cine-cta)] underline"
        onClick={() => setExpandido((v) => !v)}
      >
        {expandido ? "Ver menos" : "Ver más"}
      </button>

      {errorLocal ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {errorLocal}
        </p>
      ) : null}

      {modo === "aceptar" ? (
        <FormularioInline titulo="Tiempo estimado" esOscura={esNuevo} onCerrar={cerrarModo}>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...TIEMPOS_MIN, tiempoBaseMin]))
              .sort((a, b) => a - b)
              .map((m) => (
                <Chip
                  key={m}
                  activo={tiempoEstimado === m}
                  onClick={() => setTiempoEstimado(m)}
                >
                  {m} min
                </Chip>
              ))}
          </div>
          <button
            type="button"
            disabled={procesando}
            className={`${btnPrincipal} mt-3 w-full`}
            onClick={() =>
              void llamarRpc("aceptar_pedido", {
                p_pedido_id: pedido.id,
                p_tiempo_estimado_min: tiempoEstimado,
              })
            }
          >
            {procesando ? "Guardando…" : "Confirmar"}
          </button>
        </FormularioInline>
      ) : null}

      {modo === "rechazar" ? (
        <FormularioInline titulo="Motivo de rechazo" esOscura={esNuevo} onCerrar={cerrarModo}>
          <ChipsMotivo
            seleccion={motivoSeleccionado}
            otro={motivoOtro}
            onSeleccion={setMotivoSeleccionado}
            onOtroChange={setMotivoOtro}
          />
          <button
            type="button"
            disabled={
              procesando ||
              !motivoSeleccionado ||
              (motivoSeleccionado === "Otro" && !motivoOtro.trim())
            }
            className={`${btnPrincipal} mt-3 w-full`}
            onClick={() =>
              void llamarRpc("rechazar_pedido", {
                p_pedido_id: pedido.id,
                p_motivo: motivoFinal,
              })
            }
          >
            {procesando ? "Guardando…" : "Confirmar rechazo"}
          </button>
        </FormularioInline>
      ) : null}

      {modo === "enviar" ? (
        <FormularioInline titulo="Repartidor" esOscura={esNuevo} onCerrar={cerrarModo}>
          <input
            value={repartidor}
            onChange={(e) => setRepartidor(e.target.value)}
            className="w-full rounded-lg border border-line bg-background px-3 py-2 text-sm"
            placeholder="Nombre del repartidor"
          />
          <button
            type="button"
            disabled={procesando || !repartidor.trim()}
            className={`${btnPrincipal} mt-3 w-full`}
            onClick={() =>
              void llamarRpc("enviar_pedido", {
                p_pedido_id: pedido.id,
                p_repartidor: repartidor.trim(),
              })
            }
          >
            {procesando ? "Guardando…" : "Confirmar"}
          </button>
        </FormularioInline>
      ) : null}

      {modo === "entregar" ? (
        <FormularioInline titulo="Confirmar entrega" esOscura={esNuevo} onCerrar={cerrarModo}>
          {pedido.metodo_pago === "efectivo" ? (
            <p className={secundarioXs}>
              Cambio a llevar:{" "}
              <span className={`font-semibold ${esNuevo ? "text-crema" : "text-tinta"}`}>
                {cambio != null ? formatoMoneda(cambio) : formatoMoneda(0)}
              </span>
              {pedido.paga_con != null ? (
                <span className="block">
                  Cliente paga con {formatoMoneda(pedido.paga_con)} · Total{" "}
                  {formatoMoneda(pedido.total ?? 0)}
                </span>
              ) : null}
            </p>
          ) : (
            <p className={secundarioXs}>Pago con tarjeta: se marca como entregado.</p>
          )}
          <button
            type="button"
            disabled={procesando}
            className={`${btnPrincipal} mt-3 w-full`}
            onClick={() => {
              const monto =
                pedido.metodo_pago === "efectivo"
                  ? (pedido.paga_con ?? pedido.total ?? null)
                  : null;
              void llamarRpc("entregar_pedido", {
                p_pedido_id: pedido.id,
                p_monto_recibido: monto,
              });
            }}
          >
            {procesando ? "Guardando…" : "Confirmar entrega"}
          </button>
        </FormularioInline>
      ) : null}

      {modo === "cancelar" ? (
        <FormularioInline titulo="Cancelar pedido" esOscura={esNuevo} onCerrar={cerrarModo}>
          <ChipsMotivo
            seleccion={motivoSeleccionado}
            otro={motivoOtro}
            onSeleccion={setMotivoSeleccionado}
            onOtroChange={setMotivoOtro}
          />
          <button
            type="button"
            disabled={procesando || !motivoFinal}
            className="mt-3 w-full rounded-full bg-naranja px-5 py-2.5 text-[15px] font-bold text-white disabled:opacity-60"
            onClick={() =>
              void llamarRpc("cancelar_pedido", {
                p_pedido_id: pedido.id,
                p_motivo: motivoFinal,
              })
            }
          >
            {procesando ? "Guardando…" : "Confirmar cancelación"}
          </button>
        </FormularioInline>
      ) : null}

      {accionesActivas ? (
        <AccionesEstado
          estado={pedido.estado}
          esOscura={esNuevo}
          procesando={procesando}
          onAceptar={() => abrirModo("aceptar")}
          onRechazar={() => abrirModo("rechazar")}
          onListo={() => void llamarRpc("marcar_listo", { p_pedido_id: pedido.id })}
          onCancelar={() => abrirModo("cancelar")}
          onEnviar={() => abrirModo("enviar")}
          onEntregar={() => abrirModo("entregar")}
        />
      ) : null}
    </article>
  );
}

function Chip({
  children,
  activo,
  onClick,
}: {
  children: ReactNode;
  activo: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={activo ? chipBosqueOn : `${chipBosqueOff} border-borde bg-white text-tinta`}
    >
      {children}
    </button>
  );
}

function ChipsMotivo({
  seleccion,
  otro,
  onSeleccion,
  onOtroChange,
}: {
  seleccion: string | null;
  otro: string;
  onSeleccion: (m: string) => void;
  onOtroChange: (t: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {MOTIVOS.map((m) => (
          <Chip key={m} activo={seleccion === m} onClick={() => onSeleccion(m)}>
            {m}
          </Chip>
        ))}
      </div>
      {seleccion === "Otro" ? (
        <textarea
          value={otro}
          onChange={(e) => onOtroChange(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-line px-2 py-1.5 text-xs"
          placeholder="Describe el motivo"
        />
      ) : null}
    </div>
  );
}

function FormularioInline({
  titulo,
  onCerrar,
  children,
  esOscura = false,
}: {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  esOscura?: boolean;
}) {
  const cerrarClass = esOscura
    ? "text-salvia-oscuro hover:text-crema"
    : "text-salvia hover:text-tinta";
  return (
    <div className="mt-3 border-t border-dashed border-borde pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold">{titulo}</p>
        <button
          type="button"
          className={cerrarClass}
          aria-label="Cerrar"
          onClick={onCerrar}
        >
          ✕
        </button>
      </div>
      {children}
    </div>
  );
}

function AccionesEstado({
  estado,
  esOscura = false,
  procesando,
  onAceptar,
  onRechazar,
  onListo,
  onCancelar,
  onEnviar,
  onEntregar,
}: {
  estado: PedidoDomicilioFila["estado"];
  esOscura?: boolean;
  procesando: boolean;
  onAceptar: () => void;
  onRechazar: () => void;
  onListo: () => void;
  onCancelar: () => void;
  onEnviar: () => void;
  onEntregar: () => void;
}) {
  const guardando = procesando;

  switch (estado) {
    case "pendiente":
      return (
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            disabled={guardando}
            className={`${esOscura ? btnLima : btnPrincipal} w-full`}
            onClick={onAceptar}
          >
            {guardando ? "Guardando…" : "Aceptar"}
          </button>
          <button
            type="button"
            disabled={guardando}
            className={esOscura ? `${btnContornoOscuro} w-full` : btnPeligro}
            onClick={onRechazar}
          >
            Rechazar
          </button>
        </div>
      );
    case "en_preparacion":
      return (
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            disabled={guardando}
            className={`${btnPrincipal} w-full`}
            onClick={onListo}
          >
            {guardando ? "Guardando…" : "Marcar listo"}
          </button>
          <button type="button" disabled={guardando} className={btnPeligro} onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      );
    case "listo":
      return (
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            disabled={guardando}
            className={`${btnPrincipal} w-full`}
            onClick={onEnviar}
          >
            {guardando ? "Guardando…" : "Enviar"}
          </button>
          <button type="button" disabled={guardando} className={btnPeligro} onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      );
    case "en_camino":
      return (
        <div className="mt-3">
          <button
            type="button"
            disabled={guardando}
            className={`${btnPrincipal} w-full`}
            onClick={onEntregar}
          >
            {guardando ? "Guardando…" : "Entregar"}
          </button>
        </div>
      );
    default:
      return null;
  }
}