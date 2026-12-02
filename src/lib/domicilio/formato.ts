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

export function etiquetaPago(pedido: {
  metodo_pago: string | null;
  pago_estado: string;
  total: number | null;
}): "Pagado" | string {
  if (pedido.pago_estado === "pagado") {
    return "Pagado";
  }
  const total = pedido.total ?? 0;
  return `Cobrar ${formatoMoneda(total)}`;
}