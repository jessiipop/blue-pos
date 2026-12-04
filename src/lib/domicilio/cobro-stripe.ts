import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getStripe, idStripe } from "@/lib/stripe";

export const MINIMO_CENTAVOS = 1000;

export function centavosDe(pesos: number) {
  return Math.round(pesos * 100);
}

export function montoDeCentavos(centavos: number) {
  return centavos / 100;
}

export type PedidoParaCobro = {
  id: string;
  venta_id: string;
  cliente_id: string;
  metodo_pago: string | null;
  pago_estado: string;
  total: number | null;
  stripe_payment_intent_id: string | null;
};

export async function sincronizarPagoTarjeta(datos: {
  admin: SupabaseClient;
  pedidoId: string;
  paymentIntent: Stripe.PaymentIntent;
  stripe?: Stripe | null;
}) {
  const stripe = datos.stripe ?? getStripe();
  const pi = datos.paymentIntent;
  const metaPedido = pi.metadata?.pedido_id?.trim() ?? "";
  const metaVenta = pi.metadata?.venta_id?.trim() ?? "";

  if (metaPedido && metaPedido !== datos.pedidoId) {
    return { error: "El pago no corresponde a este pedido." };
  }

  if (pi.status !== "succeeded") {
    return { error: "Stripe todavía no marca este pago como cobrado." };
  }

  if (pi.currency !== "mxn") {
    return { error: "El pago no está en pesos mexicanos." };
  }

  const monto = montoDeCentavos(pi.amount_received ?? pi.amount ?? 0);
  if (monto <= 0) {
    return { error: "Stripe no devolvió un monto cobrado." };
  }

  const piId = idStripe(pi.id);
  if (!piId) {
    return { error: "Falta el identificador del PaymentIntent." };
  }

  if (metaVenta) {
    const { data: pedido, error: pedidoError } = await datos.admin
      .from("pedidos_domicilio")
      .select("venta_id")
      .eq("id", datos.pedidoId)
      .maybeSingle();
    if (pedidoError) {
      return { error: pedidoError.message };
    }
    if (pedido?.venta_id !== metaVenta) {
      return { error: "La venta del pedido no coincide con Stripe." };
    }
  }

  const { error: rpcError } = await datos.admin.rpc("domicilio_completar_pago_tarjeta", {
    p_pedido_id: datos.pedidoId,
    p_payment_intent_id: piId,
    p_monto: monto,
  });

  if (rpcError) {
    const reconciliado = await reembolsarPagoPedidoRechazado({
      admin: datos.admin,
      stripe,
      pedidoId: datos.pedidoId,
      paymentIntentId: piId,
      monto,
      rpcError: rpcError.message,
    });
    if (reconciliado) {
      return {
        error: null,
        monto,
        paymentIntentId: piId,
        reembolsado: true as const,
        mensaje: reconciliado,
      };
    }
    return { error: rpcError.message };
  }

  return { error: null, monto, paymentIntentId: piId };
}

async function reembolsarPagoPedidoRechazado(datos: {
  admin: SupabaseClient;
  stripe: Stripe | null;
  pedidoId: string;
  paymentIntentId: string;
  monto: number;
  rpcError: string;
}) {
  if (
    !datos.rpcError.includes("no está abierta") &&
    !datos.rpcError.includes("no puede recibir un pago")
  ) {
    return null;
  }

  const { data: pedido, error: pedidoError } = await datos.admin
    .from("pedidos_domicilio")
    .select("id, estado, pago_estado, venta_id, ventas ( estado )")
    .eq("id", datos.pedidoId)
    .maybeSingle();

  if (pedidoError || !pedido) {
    return null;
  }

  const ventasRaw = pedido.ventas as { estado: string } | { estado: string }[] | null;
  const venta = Array.isArray(ventasRaw) ? (ventasRaw[0] ?? null) : ventasRaw;
  const ventaCerrada = venta?.estado === "cancelada" || venta?.estado === "cobrada";
  const pedidoRechazado = pedido.estado === "rechazado";

  if (!ventaCerrada || !pedidoRechazado) {
    return null;
  }

  if (pedido.pago_estado === "reembolsado") {
    return "Este pedido fue rechazado y el pago ya está reembolsado.";
  }

  if (!datos.stripe) {
    return null;
  }

  try {
    await datos.stripe.refunds.create({
      payment_intent: datos.paymentIntentId,
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "";
    if (!mensaje.toLowerCase().includes("already been refunded")) {
      return null;
    }
  }

  await datos.admin
    .from("pedidos_domicilio")
    .update({
      pago_estado: "reembolsado",
      stripe_payment_intent_id: datos.paymentIntentId,
    })
    .eq("id", datos.pedidoId);

  return `La cocina rechazó este pedido (${datos.monto.toFixed(2)} MXN). Tu pago con tarjeta fue reembolsado.`;
}

export function descripcionPedido(folio: string | null, pedidoId: string) {
  if (folio) return `Pedido a domicilio ${folio}`;
  return `Pedido a domicilio (${pedidoId})`;
}