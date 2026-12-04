import { sincronizarPagoTarjeta } from "@/lib/domicilio/cobro-stripe";
import { getStripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  const stripe = getStripe();
  const secreto = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secreto) {
    return Response.json(
      { error: "Faltan STRIPE_SECRET_KEY o STRIPE_WEBHOOK_SECRET." },
      { status: 500 },
    );
  }

  const firma = request.headers.get("stripe-signature");
  if (!firma) {
    return Response.json({ error: "Falta la firma de Stripe." }, { status: 400 });
  }

  const cuerpo = await request.text();
  let evento;
  try {
    evento = stripe.webhooks.constructEvent(cuerpo, firma, secreto);
  } catch {
    return Response.json({ error: "Firma de webhook inválida." }, { status: 400 });
  }

  if (evento.type !== "payment_intent.succeeded") {
    return Response.json({ recibido: true });
  }

  const intent = evento.data.object;
  const canal = intent.metadata?.canal?.trim() ?? "";
  const pedidoId = intent.metadata?.pedido_id?.trim() ?? "";
  if (canal !== "domicilio" || !pedidoId) {
    return Response.json({ recibido: true, ignorado: true });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return Response.json({ recibido: true, sincronizado: false });
  }

  const resultado = await sincronizarPagoTarjeta({
    admin,
    pedidoId,
    paymentIntent: intent,
    stripe,
  });

  if (resultado.error) {
    return Response.json({ error: resultado.error }, { status: 409 });
  }

  return Response.json({ recibido: true, sincronizado: true });
}