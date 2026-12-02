"use client";

import {
  enlaceMaps,
  enlaceTel,
  enlaceWhatsApp,
  etiquetaPago,
  formatoHora,
  formatoMoneda,
} from "@/lib/domicilio/formato";
import type { LineaDetalle, PedidoDomicilioFila, PedidoEvento } from "@/lib/domicilio/tipos";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useCallback, useEffect, useState, type ReactNode } from "react";

const MOTIVOS_RECHAZO = [
  "Sin existencias",
  "Fuera de zona",
  "Cerrado",
] as const;

type Props = {
  pedido: PedidoDomicilioFila;
  tiempoBaseMin: number;
  onCerrar: () => void;
  onActualizado: () => void;
  onError: (msg: string | null) => void;
  onMensaje: (msg: string | null) => void;
};

export function PanelDetalleDomicilio({
  pedido,
  tiempoBaseMin,
  onCerrar,
  onActualizado,
  onError,
  onMensaje,
}: Props) {
  const supabase = getSupabaseBrowser()!;
  const [lineas, setLineas] = useState<LineaDetalle[]>([]);
  const [componentesCombo, setComponentesCombo] = useState<
    Map<string, { nombre: string; cantidad: number }[]>
  >(new Map());
  const [eventos, setEventos] = useState<PedidoEvento[]>([]);
  const [procesando, setProcesando] = useState(false);

  const [modalAceptar, setModalAceptar] = useState(false);
  const [tiempoEstimado, setTiempoEstimado] = useState(tiempoBaseMin);

  const [modalRechazar, setModalRechazar] = useState<"cerrado" | "motivo" | "otro">("cerrado");
  const [motivoRechazoOtro, setMotivoRechazoOtro] = useState("");

  const [repartidor, setRepartidor] = useState("");
  const [modalEnviar, setModalEnviar] = useState(false);

  const [modalEntregar, setModalEntregar] = useState(false);
  const [montoRecibido, setMontoRecibido] = useState("");

  const [cancelarPaso, setCancelarPaso] = useState<0 | 1 | 2>(0);
  const [motivoCancelar, setMotivoCancelar] = useState("");

  const folio = pedido.ventas?.folio ?? pedido.id.slice(0, 8);

  const cargarDetalle = useCallback(async () => {
    const [lineasRes, eventosRes] = await Promise.all([
      supabase
        .from("venta_lineas")
        .select(
          "id, producto_id, cantidad, precio_unitario, notas, productos ( nombre, tipo )",
        )
        .eq("venta_id", pedido.venta_id)
        .order("id"),
      supabase
        .from("pedido_domicilio_eventos")
        .select("id, estado_anterior, estado_nuevo, nota, created_at")
        .eq("pedido_id", pedido.id)
        .order("created_at", { ascending: true }),
    ]);

    if (lineasRes.error) {
      onError(lineasRes.error.message);
      return;
    }
    if (eventosRes.error) {
      onError(eventosRes.error.message);
      return;
    }

    const list = (lineasRes.data ?? []).map((l) => ({
      ...l,
      cantidad: Number(l.cantidad),
      precio_unitario: Number(l.precio_unitario),
      productos: Array.isArray(l.productos) ? l.productos[0] : l.productos,
    })) as LineaDetalle[];

    setLineas(list);
    setEventos(eventosRes.data ?? []);

    const combos = list.filter((l) => l.productos?.tipo === "combo" && l.producto_id);
    const mapa = new Map<string, { nombre: string; cantidad: number }[]>();

    await Promise.all(
      combos.map(async (l) => {
        if (!l.producto_id) return;
        const { data } = await supabase
          .from("combo_componentes")
          .select("cantidad, productos:producto_id ( nombre )")
          .eq("combo_id", l.producto_id);
        const filas =
          data?.map((c) => {
            const raw = c.productos as { nombre?: string } | { nombre?: string }[] | null;
            const nombre = Array.isArray(raw)
              ? raw[0]?.nombre
              : raw?.nombre;
            return {
              nombre: nombre ?? "Componente",
              cantidad: Number(c.cantidad) * l.cantidad,
            };
          }) ?? [];
        mapa.set(l.id, filas);
      }),
    );
    setComponentesCombo(mapa);
  }, [supabase, pedido.venta_id, pedido.id, onError]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargarDetalle(), 0);
    return () => window.clearTimeout(t);
  }, [cargarDetalle]);

  async function llamarRpc(
    nombre: string,
    args: Record<string, unknown>,
    okMsg: string,
  ) {
    onError(null);
    onMensaje(null);
    setProcesando(true);
    const { error } = await supabase.rpc(nombre, args);
    setProcesando(false);
    if (error) {
      onError(error.message);
      return;
    }
    onMensaje(okMsg);
    onActualizado();
    await cargarDetalle();
  }

  const tel = enlaceTel(pedido.telefono);
  const wa = enlaceWhatsApp(pedido.telefono, `Hola, sobre el pedido ${folio}`);
  const maps = enlaceMaps(pedido);
  const pagoEtiqueta = etiquetaPago(pedido);
  const cambio =
    pedido.metodo_pago === "efectivo" &&
    pedido.paga_con != null &&
    pedido.total != null &&
    pedido.paga_con >= pedido.total
      ? pedido.paga_con - pedido.total
      : null;

  return (
  <>
      <aside
        className="cine-panel fixed bottom-0 right-0 top-14 z-40 flex w-full max-w-md flex-col border-l border-line shadow-xl"
        role="complementary"
        aria-label="Detalle del pedido"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-lg font-semibold">{folio}</h2>
          <button
            type="button"
            className="cine-btn-secondary px-3 py-1.5 text-sm"
            onClick={onCerrar}
          >
            Cerrar
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <section className="space-y-2 text-sm">
            <h3 className="font-semibold">Contacto</h3>
            <p>{pedido.nombre_contacto ?? "—"}</p>
            <div className="flex flex-wrap gap-2">
              {tel ? (
                <a href={tel} className="cine-btn-secondary px-3 py-1.5 text-xs">
                  Llamar
                </a>
              ) : null}
              {wa ? (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cine-btn-secondary px-3 py-1.5 text-xs"
                >
                  WhatsApp
                </a>
              ) : null}
            </div>
            <p className="text-muted">{pedido.telefono}</p>
          </section>

          <section className="mt-4 space-y-1 text-sm">
            <h3 className="font-semibold">Dirección</h3>
            <p>
              {[pedido.calle, pedido.numero, pedido.colonia, pedido.cp]
                .filter(Boolean)
                .join(", ")}
            </p>
            {pedido.referencias ? (
              <p className="text-muted">Ref: {pedido.referencias}</p>
            ) : null}
            <a
              href={maps}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-[var(--cine-cta)] underline"
            >
              Abrir en Google Maps
            </a>
          </section>

          <section className="mt-4">
            <h3 className="text-sm font-semibold">Productos</h3>
            <ul className="mt-2 space-y-3 text-sm">
              {lineas.map((l) => (
                <li key={l.id} className="rounded-lg border border-line bg-background px-3 py-2">
                  <LineaProducto
                    nombre={l.productos?.nombre ?? "Producto"}
                    cantidad={l.cantidad}
                    precio={l.precio_unitario}
                    notas={l.notas}
                  />
                  {componentesCombo.get(l.id)?.length ? (
                    <ul className="mt-2 border-t border-line pt-2 text-xs text-muted">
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
          </section>

          {pedido.notas ? (
            <p className="mt-4 text-sm">
              <span className="font-semibold">Notas: </span>
              {pedido.notas}
            </p>
          ) : null}

          <section className="mt-4 rounded-lg bg-background px-3 py-2 text-sm">
            <p>Subtotal: {formatoMoneda(pedido.subtotal ?? 0)}</p>
            <p>Envío: {formatoMoneda(pedido.costo_envio ?? 0)}</p>
            <p className="mt-1 font-semibold">Total: {formatoMoneda(pedido.total ?? 0)}</p>
            <p className="mt-2">
              Pago: {pedido.metodo_pago} · <span className="font-medium">{pagoEtiqueta}</span>
            </p>
            {cambio != null ? (
              <p className="text-muted">Paga con {formatoMoneda(pedido.paga_con!)} · Cambio{" "}
                {formatoMoneda(cambio)}
              </p>
            ) : null}
          </section>

          <section className="mt-4">
            <h3 className="text-sm font-semibold">Historial</h3>
            <ol className="mt-2 space-y-1 text-xs text-muted">
              {eventos.map((e) => (
                <li key={e.id}>
                  {formatoHora(e.created_at)} —{" "}
                  {e.estado_anterior ? `${e.estado_anterior} → ` : ""}
                  {e.estado_nuevo}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="border-t border-line px-4 py-3">
          <AccionesPedido
            pedido={pedido}
            procesando={procesando}
            onAceptar={() => {
              setTiempoEstimado(tiempoBaseMin);
              setModalAceptar(true);
            }}
            onRechazar={() => setModalRechazar("motivo")}
            onListo={() => void llamarRpc("marcar_listo", { p_pedido_id: pedido.id }, "Pedido listo.")}
            onCancelar={() => setCancelarPaso(1)}
            onEnviar={() => setModalEnviar(true)}
            onEntregar={() => {
              setMontoRecibido(String(pedido.total ?? ""));
              setModalEntregar(true);
            }}
          />
        </div>
      </aside>

      {modalAceptar ? (
        <ModalSimple titulo="Aceptar pedido" onCerrar={() => setModalAceptar(false)}>
          <p className="text-sm text-muted">Tiempo estimado de entrega</p>
          <select
            className="mt-2 w-full rounded-lg border border-line bg-background px-3 py-2 text-sm"
            value={tiempoEstimado}
            onChange={(e) => setTiempoEstimado(Number(e.target.value))}
          >
            {Array.from(new Set([20, 30, 45, 60, tiempoBaseMin]))
              .sort((a, b) => a - b)
              .map((m) => (
              <option key={m} value={m}>
                {m} minutos
              </option>
              ))}
          </select>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="cine-btn-secondary px-3 py-2 text-sm" onClick={() => setModalAceptar(false)}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={procesando}
              className="cine-btn-primary px-3 py-2 text-sm"
              onClick={() => {
                setModalAceptar(false);
                void llamarRpc(
                  "aceptar_pedido",
                  { p_pedido_id: pedido.id, p_tiempo_estimado_min: tiempoEstimado },
                  "Pedido en preparación.",
                );
              }}
            >
              Confirmar
            </button>
          </div>
        </ModalSimple>
      ) : null}

      {modalRechazar !== "cerrado" ? (
        <ModalSimple titulo="Rechazar pedido" onCerrar={() => setModalRechazar("cerrado")}>
          {modalRechazar === "motivo" ? (
            <ul className="flex flex-col gap-2">
              {MOTIVOS_RECHAZO.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="cine-btn-secondary px-3 py-2 text-left text-sm"
                  disabled={procesando}
                  onClick={() => {
                    setModalRechazar("cerrado");
                    void llamarRpc(
                      "rechazar_pedido",
                      { p_pedido_id: pedido.id, p_motivo: m },
                      "Pedido rechazado.",
                    );
                  }}
                >
                  {m}
                </button>
              ))}
              <button
                type="button"
                className="cine-btn-secondary px-3 py-2 text-left text-sm"
                onClick={() => setModalRechazar("otro")}
              >
                Otro…
              </button>
            </ul>
          ) : (
            <>
              <textarea
                value={motivoRechazoOtro}
                onChange={(e) => setMotivoRechazoOtro(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                placeholder="Motivo"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  className="cine-btn-primary px-3 py-2 text-sm"
                  disabled={procesando || !motivoRechazoOtro.trim()}
                  onClick={() => {
                    setModalRechazar("cerrado");
                    void llamarRpc(
                      "rechazar_pedido",
                      {
                        p_pedido_id: pedido.id,
                        p_motivo: motivoRechazoOtro.trim(),
                      },
                      "Pedido rechazado.",
                    );
                  }}
                >
                  Rechazar
                </button>
              </div>
            </>
          )}
        </ModalSimple>
      ) : null}

      {modalEnviar ? (
        <ModalSimple titulo="Enviar pedido" onCerrar={() => setModalEnviar(false)}>
          <label className="text-sm font-medium">Repartidor</label>
          <input
            value={repartidor}
            onChange={(e) => setRepartidor(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
          />
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="cine-btn-secondary px-3 py-2 text-sm" onClick={() => setModalEnviar(false)}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={procesando || !repartidor.trim()}
              className="cine-btn-primary px-3 py-2 text-sm"
              onClick={() => {
                setModalEnviar(false);
                void llamarRpc(
                  "enviar_pedido",
                  { p_pedido_id: pedido.id, p_repartidor: repartidor.trim() },
                  "Pedido en camino.",
                );
              }}
            >
              Enviar
            </button>
          </div>
        </ModalSimple>
      ) : null}

      {modalEntregar ? (
        <ModalSimple titulo="Entregar pedido" onCerrar={() => setModalEntregar(false)}>
          {pedido.metodo_pago === "efectivo" ? (
            <>
              <label className="text-sm font-medium">Monto recibido</label>
              <input
                type="number"
                step="0.01"
                value={montoRecibido}
                onChange={(e) => setMontoRecibido(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
              />
            </>
          ) : (
            <p className="text-sm text-muted">Pago con tarjeta: solo se marca entregado.</p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="cine-btn-secondary px-3 py-2 text-sm" onClick={() => setModalEntregar(false)}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={procesando}
              className="cine-btn-primary px-3 py-2 text-sm"
              onClick={() => {
                setModalEntregar(false);
                const monto =
                  pedido.metodo_pago === "efectivo"
                    ? Number(montoRecibido)
                    : undefined;
                void llamarRpc(
                  "entregar_pedido",
                  {
                    p_pedido_id: pedido.id,
                    p_monto_recibido: monto ?? null,
                  },
                  "Pedido entregado.",
                );
              }}
            >
              Confirmar entrega
            </button>
          </div>
        </ModalSimple>
      ) : null}

      {cancelarPaso > 0 ? (
        <div
          className="overlay-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
          role="presentation"
          onClick={() => setCancelarPaso(0)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="cine-panel w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {cancelarPaso === 1 ? (
              <>
                <h2 className="text-lg font-semibold">¿Cancelar pedido?</h2>
                <p className="mt-2 text-sm text-muted">
                  Se devolverá el inventario y el pedido quedará cancelado.
                </p>
                <div className="mt-6 flex justify-end gap-2">
                  <button
                    type="button"
                    className="cine-btn-secondary px-3 py-2 text-sm"
                    onClick={() => setCancelarPaso(0)}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    className="cine-btn-primary px-3 py-2 text-sm"
                    onClick={() => setCancelarPaso(2)}
                  >
                    Sí, continuar
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Confirmar cancelación</h2>
                <textarea
                  value={motivoCancelar}
                  onChange={(e) => setMotivoCancelar(e.target.value)}
                  rows={3}
                  className="mt-3 w-full rounded-lg border border-line px-3 py-2 text-sm"
                  placeholder="Motivo (opcional)"
                />
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="cine-btn-secondary px-3 py-2 text-sm"
                    onClick={() => setCancelarPaso(1)}
                  >
                    Volver
                  </button>
                  <button
                    type="button"
                    disabled={procesando}
                    className="cine-btn-primary !bg-danger px-3 py-2 text-sm"
                    onClick={() => {
                      setCancelarPaso(0);
                      void llamarRpc(
                        "cancelar_pedido",
                        {
                          p_pedido_id: pedido.id,
                          p_motivo: motivoCancelar.trim() || null,
                        },
                        "Pedido cancelado.",
                      );
                    }}
                  >
                    Confirmar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function LineaProducto({
  nombre,
  cantidad,
  precio,
  notas,
}: {
  nombre: string;
  cantidad: number;
  precio: number;
  notas: string | null;
}) {
  return (
    <div className="flex justify-between gap-2">
      <span>
        {nombre} × {cantidad}
        {notas ? <span className="block text-xs text-muted">{notas}</span> : null}
      </span>
      <span>{formatoMoneda(precio * cantidad)}</span>
    </div>
  );
}

function AccionesPedido({
  pedido,
  procesando,
  onAceptar,
  onRechazar,
  onListo,
  onCancelar,
  onEnviar,
  onEntregar,
}: {
  pedido: PedidoDomicilioFila;
  procesando: boolean;
  onAceptar: () => void;
  onRechazar: () => void;
  onListo: () => void;
  onCancelar: () => void;
  onEnviar: () => void;
  onEntregar: () => void;
}) {
  const disabled = procesando;
  switch (pedido.estado) {
    case "pendiente":
      return (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={disabled} className="cine-btn-primary flex-1 px-3 py-2 text-sm" onClick={onAceptar}>
            Aceptar
          </button>
          <button type="button" disabled={disabled} className="cine-btn-secondary flex-1 px-3 py-2 text-sm" onClick={onRechazar}>
            Rechazar
          </button>
        </div>
      );
    case "en_preparacion":
      return (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={disabled} className="cine-btn-primary flex-1 px-3 py-2 text-sm" onClick={onListo}>
            Marcar listo
          </button>
          <button type="button" disabled={disabled} className="cine-btn-secondary px-3 py-2 text-sm" onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      );
    case "listo":
      return (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={disabled} className="cine-btn-primary flex-1 px-3 py-2 text-sm" onClick={onEnviar}>
            Enviar
          </button>
          <button type="button" disabled={disabled} className="cine-btn-secondary px-3 py-2 text-sm" onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      );
    case "en_camino":
      return (
        <button type="button" disabled={disabled} className="cine-btn-primary w-full px-3 py-2 text-sm" onClick={onEntregar}>
          Entregar
        </button>
      );
    default:
      return (
        <p className="text-center text-xs text-muted">Sin acciones para este estado.</p>
      );
  }
}

function ModalSimple({
  titulo,
  onCerrar,
  children,
}: {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="overlay-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="cine-panel w-full max-w-sm p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">{titulo}</h2>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}