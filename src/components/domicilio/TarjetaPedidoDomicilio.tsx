"use client";

import {
  etiquetaPago,
  formatoHora,
  formatoMoneda,
  minutosTranscurridos,
} from "@/lib/domicilio/formato";
import type { PedidoDomicilioFila } from "@/lib/domicilio/tipos";

type Props = {
  pedido: PedidoDomicilioFila;
  tiempoBaseMin: number;
  seleccionado: boolean;
  onSeleccionar: () => void;
};

function claseMinutos(elapsed: number, estimado: number): string {
  if (estimado <= 0) return "text-muted";
  if (elapsed >= estimado) return "font-semibold text-[var(--cine-busy)]";
  if (elapsed >= estimado * 0.8) return "font-semibold text-[var(--cine-gold)]";
  return "text-muted";
}

export function TarjetaPedidoDomicilio({
  pedido,
  tiempoBaseMin,
  seleccionado,
  onSeleccionar,
}: Props) {
  const folio = pedido.ventas?.folio ?? pedido.id.slice(0, 8);
  const desde =
    pedido.estado === "pendiente"
      ? pedido.created_at
      : pedido.aceptado_at ?? pedido.created_at;
  const estimado =
    pedido.tiempo_estimado_min ??
    (pedido.estado === "pendiente" ? tiempoBaseMin : tiempoBaseMin);
  const minutos = minutosTranscurridos(desde);
  const pago = etiquetaPago(pedido);
  const pagado = pago === "Pagado";

  return (
    <button
      type="button"
      onClick={onSeleccionar}
      className={`w-full rounded-xl border px-3 py-3 text-left text-sm transition-colors ${
        seleccionado
          ? "border-[var(--cine-cta)] bg-[var(--accent-soft)]"
          : "border-line bg-background hover:border-[var(--cine-cta)]/40"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold">{folio}</span>
        <span className="text-xs text-muted">{formatoHora(pedido.created_at)}</span>
      </div>
      <p className={`mt-1 text-xs ${claseMinutos(minutos, estimado)}`}>
        {minutos} min
        {pedido.tiempo_estimado_min ? (
          <span className="text-muted"> / {pedido.tiempo_estimado_min} min est.</span>
        ) : null}
      </p>
      <p className="mt-1 truncate text-xs text-muted">
        {pedido.colonia ?? "Sin colonia"}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{formatoMoneda(pedido.total ?? 0)}</span>
        <span className="text-xs capitalize text-muted">
          {pedido.metodo_pago ?? "—"}
        </span>
      </div>
      <span
        className={`mt-2 inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
          pagado
            ? "bg-[var(--cine-ok)]/15 text-[var(--cine-ok)]"
            : "bg-[var(--cine-gold)]/20 text-foreground"
        }`}
      >
        {pago}
      </span>
    </button>
  );
}