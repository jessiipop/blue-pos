import { formatoMoneda } from "@/lib/comboDescuento";

export { formatoMoneda };

export function formatoHora(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function minutosTranscurridos(desde: string): number {
  return Math.floor((Date.now() - new Date(desde).getTime()) / 60_000);
}

/** Folio corto en tarjeta: D-0001 o abreviatura de legados largos. */
export function folioDomicilioVisible(
  folio: string | null | undefined,
  ventaId: string,
): string {
  if (!folio) return ventaId.slice(0, 8);
  if (/^D-\d{4}$/.test(folio)) return folio;
  if (folio.startsWith("D-")) {
    const sufijo = folio.match(/-([a-f0-9]{4})$/i)?.[1];
    if (sufijo) return `D-·${sufijo}`;
    if (folio.length > 12) return `${folio.slice(0, 10)}…`;
  }
  return folio.length > 14 ? `${folio.slice(0, 12)}…` : folio;
}

export function telefonoLimpio(tel: string | null | undefined): string | null {
  if (!tel) return null;
  const digits = tel.replace(/\D/g, "");
  return digits.length >= 10 ? digits : null;
}

export function enlaceTel(telefono: string | null): string | null {
  const d = telefonoLimpio(telefono);
  return d ? `tel:+${d.startsWith("52") ? d : `52${d}`}` : null;
}

export function enlaceWhatsApp(telefono: string | null, texto?: string): string | null {
  const d = telefonoLimpio(telefono);
  if (!d) return null;
  const num = d.startsWith("52") ? d : `52${d}`;
  const q = texto ? `?text=${encodeURIComponent(texto)}` : "";
  return `https://wa.me/${num}${q}`;
}

export function enlaceMaps(pedido: {
  calle: string | null;
  numero: string | null;
  colonia: string | null;
  cp: string | null;
}): string {
  const partes = [pedido.calle, pedido.numero, pedido.colonia, pedido.cp]
    .filter(Boolean)
    .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(partes)}`;
}

export type BadgePago = {
  texto: string;
  variante: "pagado" | "efectivo" | "tarjeta" | "tarjeta_pendiente" | "en_tienda";
};

export function badgeEntrega(tipo: "envio" | "recoger"): {
  texto: string;
  clase: string;
} {
  if (tipo === "recoger") {
    return {
      texto: "Recoger",
      clase: "bg-morado-suave text-morado-texto ring-2 ring-inset ring-morado",
    };
  }
  return {
    texto: "Envío",
    clase: "bg-naranja-suave text-naranja-texto",
  };
}

export type VarianteBadgeTiempo = "nuevo" | "a_tiempo" | "por_vencer" | "tarde";

export function badgeTiempoPedido(args: {
  estado: string;
  minutos: number;
  estimado: number;
}): { texto: string; variante: VarianteBadgeTiempo } {
  const { estado, minutos, estimado } = args;
  if (estado === "pendiente") {
    return { texto: `Nuevo · ${minutos} min`, variante: "nuevo" };
  }
  if (estimado > 0 && minutos >= estimado) {
    const extra = minutos - estimado;
    return {
      texto: extra > 0 ? `+${extra} min tarde` : "Tarde",
      variante: "tarde",
    };
  }
  if (estimado > 0 && minutos >= estimado * 0.8) {
    return {
      texto: `${minutos} / ${estimado} min`,
      variante: "por_vencer",
    };
  }
  if (estimado > 0) {
    return { texto: `${minutos} / ${estimado} min`, variante: "a_tiempo" };
  }
  return { texto: `${minutos} min`, variante: "a_tiempo" };
}

export function badgePago(pedido: {
  metodo_pago: string | null;
  pago_estado: string;
  total: number | null;
}): BadgePago {
  if (pedido.metodo_pago === "tarjeta" && pedido.pago_estado === "pagado") {
    return { texto: "Tarjeta · pagado", variante: "pagado" };
  }
  if (pedido.pago_estado === "pagado") {
    return { texto: "Pagado", variante: "pagado" };
  }
  if (pedido.metodo_pago === "en_tienda") {
    return {
      texto: `Cobrar en tienda ${formatoMoneda(pedido.total ?? 0)}`,
      variante: "en_tienda",
    };
  }
  if (pedido.metodo_pago === "tarjeta") {
    return { texto: "Tarjeta · pendiente", variante: "tarjeta_pendiente" };
  }
  return {
    texto: `Cobrar ${formatoMoneda(pedido.total ?? 0)}`,
    variante: "efectivo",
  };
}

/** @deprecated Usar badgePago */
export function etiquetaPago(pedido: {
  metodo_pago: string | null;
  pago_estado: string;
  total: number | null;
}): string {
  return badgePago(pedido).texto;
}