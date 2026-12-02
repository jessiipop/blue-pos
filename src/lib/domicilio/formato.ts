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
  variante: "pagado" | "efectivo" | "tarjeta";
};

export function badgePago(pedido: {
  metodo_pago: string | null;
  pago_estado: string;
  total: number | null;
}): BadgePago {
  if (pedido.pago_estado === "pagado") {
    return { texto: "Pagado", variante: "pagado" };
  }
  if (pedido.metodo_pago === "tarjeta") {
    return { texto: "Tarjeta · pendiente", variante: "tarjeta" };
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