import {
  MINIMO_CENTAVOS,
  centavosDe,
  descripcionPedido,
  sincronizarPagoTarjeta,
  type PedidoParaCobro,
} from "@/lib/domicilio/cobro-stripe";
import { getStripe, idStripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { exigirUsuario } from "@/lib/supabase-servidor";

export async function POST(request: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return Response.json(
      { error: "Falta STRIPE_SECRET_KEY en el servidor." },
      { status: 500 },
    );
  }

  const sesion = await exigirUsuario(request);
  if (!sesion.supabase || !sesion.userId) {
    return Response.json({ error: sesion.error }, { status: 401 });
  }

  const cuerpo = (await request.json().catch(() => null)) as { pedidoId?: string } | null;
  const pedidoId = cuerpo?.pedidoId?.trim() ?? "";
  if (!pedidoId) {
    return Response.json({ error: "Falta el pedido." }, { status: 400 });
  }

  const { data: pedido, error: pedidoError } = await sesion.supabase
    .from("pedidos_domicilio")
    .select(
      "id, venta_id, cliente_id, metodo_pago, pago_estado, estado, total, stripe_payment_intent_id, motivo_rechazo, ventas ( folio )",
    )
    .eq("id", pedidoId)
    .maybeSingle();

  if (pedidoError) {
    return Response.json({ error: pedidoError.message }, { status: 400 });
  }
  if (!pedido) {
    return Response.json({ error: "Pedido no encontrado." }, { status: 404 });
  }

  const ventasRaw = pedido.ventas as { folio: string | null } | { folio: string | null }[] | null;
  const ventas = Array.isArray(ventasRaw) ? (ventasRaw[0] ?? null) : ventasRaw;
  const fila: PedidoParaCobro = {
    id: pedido.id,
    venta_id: pedido.venta_id,
    cliente_id: pedido.cliente_id,
    metodo_pago: pedido.metodo_pago,
    pago_estado: pedido.pago_estado,
    total: pedido.total,
    stripe_payment_intent_id: pedido.stripe_payment_intent_id,
  };

  if (fila.cliente_id !== sesion.userId) {
    return Response.json({ error: "No puedes pagar este pedido." }, { status: 403 });
  }
  if (fila.metodo_pago !== "tarjeta") {
    return Response.json({ error: "Este pedido no es de pago con tarjeta." }, { status: 400 });
  }
  if (fila.pago_estado === "pagado") {
    return Response.json({ error: "Este pedido ya está pagado." }, { status: 400 });
  }
  if (fila.pago_estado === "reembolsado") {
    return Response.json({ error: "Este pedido fue reembolsado." }, { status: 400 });
  }

  const estadoPedido = String(pedido.estado ?? "");
  if (estadoPedido === "rechazado" || estadoPedido === "cancelado") {
    const motivo =
      typeof pedido.motivo_rechazo === "string" && pedido.motivo_rechazo.trim()
        ? pedido.motivo_rechazo.trim()
        : null;
    return Response.json(
      {
        error: motivo
          ? `La cocina rechazó este pedido (${motivo}). No se puede cobrar de nuevo.`
          : "Este pedido fue rechazado o cancelado. No se puede cobrar con tarjeta.",
      },
      { status: 400 },
    );
  }

  const total = Number(fila.total ?? 0);
  if (total <= 0) {
    return Response.json({ error: "El pedido no tiene un total válido." }, { status: 400 });
  }

  const centavos = centavosDe(total);
  if (centavos < MINIMO_CENTAVOS) {
    return Response.json(
      { error: "Stripe pide un mínimo de $10.00 MXN para cobrar con tarjeta." },
      { status: 400 },
    );
  }

  const folio = ventas?.folio ?? null;
  const metadata = {
    pedido_id: pedidoId,
    venta_id: fila.venta_id,
    canal: "domicilio",
  };

  try {
    if (fila.stripe_payment_intent_id) {
      const existente = await stripe.paymentIntents.retrieve(fila.stripe_payment_intent_id);
      if (existente.status === "succeeded") {
        const admin = getSupabaseAdmin();
        if (admin) {
          const sync = await sincronizarPagoTarjeta({
            admin,
            pedidoId,
            paymentIntent: existente,
            stripe,
          });
          if (!sync.error) {
            return Response.json({
              sincronizado: true,
              reembolsado: "reembolsado" in sync ? sync.reembolsado : false,
              mensaje:
                "mensaje" in sync && sync.mensaje
                  ? sync.mensaje
                  : "El pago ya se completó. Actualiza la página.",
            });
          }
        }
        return Response.json(
          { error: "El pago ya se completó en Stripe. Actualiza la página." },
          { status: 409 },
        );
      }
      if (
        existente.client_secret &&
        (existente.status === "requires_payment_method" ||
          existente.status === "requires_confirmation" ||
          existente.status === "requires_action")
      ) {
        return Response.json({
          clientSecret: existente.client_secret,
          paymentIntentId: existente.id,
        });
      }
    }

    const intent = await stripe.paymentIntents.create(
      {
        amount: centavos,
        currency: "mxn",
        automatic_payment_methods: { enabled: true },
        metadata,
        description: descripcionPedido(folio, pedidoId),
      },
      { idempotencyKey: `domicilio-pi-${pedidoId}-${centavos}` },
    );

    const piId = idStripe(intent.id);
    const admin = getSupabaseAdmin();
    if (piId && admin) {
      await admin
        .from("pedidos_domicilio")
        .update({ stripe_payment_intent_id: piId })
        .eq("id", pedidoId)
        .eq("cliente_id", sesion.userId);
    }

    if (!intent.client_secret) {
      return Response.json({ error: "Stripe no devolvió el formulario de pago." }, { status: 502 });
    }

    return Response.json({
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "No se pudo preparar el cobro.";
    return Response.json({ error: mensaje }, { status: 502 });
  }
}