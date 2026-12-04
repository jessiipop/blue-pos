import { tokenDeSesion } from "@/lib/domicilio/token-sesion";

export async function reembolsarPedidoTarjeta(pedidoId: string): Promise<string | null> {
  const token = await tokenDeSesion();
  if (!token) {
    return "Inicia sesión de nuevo.";
  }
  const respuesta = await fetch("/api/domicilio/stripe/reembolso", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ pedidoId }),
  });
  const cuerpo = (await respuesta.json().catch(() => null)) as { error?: string } | null;
  if (!respuesta.ok) {
    return cuerpo?.error ?? "No se pudo reembolsar el pago con tarjeta.";
  }
  return null;
}