"use client";

import {
  badgePago,
  badgeTiempoPedido,
  enlaceMaps,
  enlaceTel,
  enlaceWhatsApp,
  folioDomicilioVisible,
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

function claseBadge(variante: ReturnType<typeof badgePago>["variante"]): string {
  if (variante === "pagado") return `${badgeBase} bg-lima text-bosque`;
  if (variante === "tarjeta") return `${badgeBase} bg-crema text-salvia ring-1 ring-inset ring-borde`;
  return `${badgeBase} bg-naranja-suave text-naranja-texto`;
}

function claseBadgeTiempo(variante: ReturnType<typeof badgeTiempoPedido>["variante"]): string {
  if (variante === "nuevo") return `${badgeBase} bg-lima text-bosque`;
  if (variante === "tarde") return `${badgeBase} bg-naranja text-white`;
  if (variante === "por_vencer") return `${badgeBase} bg-naranja-suave text-naranja-texto`;
  return `${badgeBase} bg-lima-suave text-lima-oscuro`;
}

const cardCompact = "flex flex-col gap-[10px] rounded-[28px] p-4 text-[15px]";

function btnConfirmarFormulario(esOscura: boolean): string {
  const base = esOscura
    ? `${btnLima} mt-3 flex w-full justify-center`
    : `${btnPrincipal} mt-3 flex w-full justify-center`;
  return base;
}

export function TarjetaPedidoDomicilio({
  pedido,
  tiempoBaseMin,
  soloLectura = false,
  onActualizado,
}: Props) {
  const supabase = getSupabaseBrowser()!;
  const folioRaw = pedido.ventas?.folio ?? pedido.id;
  const folio = folioDomicilioVisible(pedido.ventas?.folio, pedido.venta_id);

  const [tick, setTick] = useState(0);
  const [lineas, setLineas] = useState<LineaDetalle[]>([]);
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
  const wa = enlaceWhatsApp(pedido.telefono, `Hola, sobre el pedido ${folioRaw}`);
  const maps = enlaceMaps(pedido);

  const motivoFinal =
    motivoSeleccionado === "Otro" ? motivoOtro.trim() : motivoSeleccionado?.trim() ?? "";

  const esNuevo = pedido.estado === "pendiente";
  const tarde = !esNuevo && estimado > 0 && minutos >= estimado;
  const shell = esNuevo
    ? `${cardCompact} bg-bosque text-crema ring-4 ring-lima`
    : tarde
      ? `${cardCompact} border-2 border-naranja bg-white text-tinta`
      : `${cardCompact} border border-borde bg-white text-tinta`;
  const secundario = esNuevo ? "text-salvia-oscuro" : "text-salvia";
  const secundarioXs = `text-[13px] ${secundario}`;

  const badgeTiempo = badgeTiempoPedido({
    estado: pedido.estado,
    minutos,
    estimado,
  });
  const visibles = lineas.slice(0, 4);
  const restantes = lineas.length - visibles.length;
  const ubicacion =
    [pedido.colonia, pedido.nombre_contacto].filter(Boolean).join(" · ") || "Sin colonia";
  const verMasClass = esNuevo
    ? "text-[13px] font-semibold text-lima underline underline-offset-2"
    : "text-[13px] font-semibold text-bosque underline underline-offset-2";

  return (
    <article className={`${shell} min-w-0`}>
      <div className="flex min-w-0 items-start justify-between gap-2">
        <span
          className="min-w-0 flex-1 truncate font-serif text-[22px] leading-none"
          title={folioRaw}
        >
          {folio}
        </span>
        <span className={`shrink-0 ${claseBadgeTiempo(badgeTiempo.variante)}`}>
          {badgeTiempo.texto}
        </span>
      </div>

      <p className={`truncate text-[13px] ${secundario}`}>{ubicacion}</p>

      {cargandoLineas ? (
        <p className={secundarioXs}>Cargando productos…</p>
      ) : lineas.length === 0 ? (
        <p className={secundarioXs}>Sin líneas</p>
      ) : (
        <ul className="space-y-0.5 text-[15px] leading-snug">
          {visibles.map((l) => (
            <li key={l.id}>
              <span className="font-semibold">{l.cantidad}×</span>{" "}
              {l.productos?.nombre ?? "Producto"}
            </li>
          ))}
          {restantes > 0 ? (
            <li className={`text-[13px] ${secundario}`}>+{restantes} más</li>
          ) : null}
        </ul>
      )}

      {pedido.notas ? (
        <p
          className={`rounded-[14px] px-3 py-2 text-[13px] ${
            esNuevo ? "bg-bosque-3 text-crema" : "bg-hover text-tinta"
          }`}
        >
          {pedido.notas}
        </p>
      ) : null}

      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="shrink-0 font-serif text-[22px] leading-none">
          {formatoMoneda(pedido.total ?? 0)}
        </span>
        <span className={`max-w-[58%] shrink truncate text-right ${claseBadge(pagoBadge.variante)}`}>
          {pagoBadge.texto}
        </span>
      </div>

      {expandido ? (
        <section className="space-y-3 border-t border-dashed border-borde pt-3 text-[13px]">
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
            <p className="font-semibold">Productos</p>
            <ul className={`mt-1 space-y-1 ${secundario}`}>
              {lineas.map((l) => (
                <li key={l.id}>
                  {l.cantidad}× {l.productos?.nombre ?? "Producto"}
                  {l.notas ? <span className="block">{l.notas}</span> : null}
                </li>
              ))}
            </ul>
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

      {errorLocal ? (
        <p role="alert" className={`${secundarioXs} text-naranja-texto`}>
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
            className={btnConfirmarFormulario(esNuevo)}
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
            className={btnConfirmarFormulario(esNuevo)}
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
            className={btnConfirmarFormulario(esNuevo)}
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
            className={btnConfirmarFormulario(esNuevo)}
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
          verMasClass={verMasClass}
          expandido={expandido}
          onToggleVerMas={() => setExpandido((v) => !v)}
          onAceptar={() => abrirModo("aceptar")}
          onRechazar={() => abrirModo("rechazar")}
          onListo={() => void llamarRpc("marcar_listo", { p_pedido_id: pedido.id })}
          onCancelar={() => abrirModo("cancelar")}
          onEnviar={() => abrirModo("enviar")}
          onEntregar={() => abrirModo("entregar")}
        />
      ) : soloLectura ? (
        <button type="button" className={verMasClass} onClick={() => setExpandido((v) => !v)}>
          {expandido ? "Ver menos" : "Ver más"}
        </button>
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
  verMasClass,
  expandido,
  onToggleVerMas,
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
  verMasClass: string;
  expandido: boolean;
  onToggleVerMas: () => void;
  onAceptar: () => void;
  onRechazar: () => void;
  onListo: () => void;
  onCancelar: () => void;
  onEnviar: () => void;
  onEntregar: () => void;
}) {
  const guardando = procesando;
  const verMas = (
    <button type="button" className={`${verMasClass} shrink-0`} onClick={onToggleVerMas}>
      {expandido ? "Ver menos" : "Ver más"}
    </button>
  );

  const btnPClass = esOscura
    ? "flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-full bg-lima px-3 text-[14px] font-bold text-bosque disabled:opacity-60"
    : "flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-full bg-bosque px-3 text-[14px] font-semibold text-crema disabled:opacity-60";

  const claseBtnS = (oscuroS: boolean) =>
    oscuroS
      ? "flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-crema/40 bg-transparent px-4 text-[14px] font-semibold text-crema disabled:opacity-60"
      : "flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-borde bg-transparent px-4 text-[14px] font-semibold text-naranja-texto disabled:opacity-60";

  const fila = (
    labelP: string,
    onP: () => void,
    labelS: string,
    onS: () => void,
    oscuroS = false,
  ) => (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex justify-start">{verMas}</div>
      <div className="flex w-full min-w-0 gap-2">
        <button
          type="button"
          disabled={guardando}
          className={btnPClass}
          onClick={onP}
        >
          {guardando ? "Guardando…" : labelP}
        </button>
        <button
          type="button"
          disabled={guardando}
          className={claseBtnS(oscuroS)}
          onClick={onS}
        >
          {labelS}
        </button>
      </div>
    </div>
  );

  switch (estado) {
    case "pendiente":
      return fila("Aceptar", onAceptar, "Rechazar", onRechazar, esOscura);
    case "en_preparacion":
      return fila("Marcar listo", onListo, "Cancelar", onCancelar);
    case "listo":
      return fila("Enviar", onEnviar, "Cancelar", onCancelar);
    case "en_camino":
      return (
        <div className="flex w-full min-w-0 flex-col gap-2">
          <div className="flex justify-start">{verMas}</div>
          <button
            type="button"
            disabled={guardando}
            className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-bosque px-4 text-[14px] font-semibold text-crema disabled:opacity-60"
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