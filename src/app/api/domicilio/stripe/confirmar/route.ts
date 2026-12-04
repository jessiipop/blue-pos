import { sincronizarPagoTarjeta } from "@/lib/domicilio/cobro-stripe";
import { getStripe } from "@/lib/stripe";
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

  const admin = getSupabaseAdmin();
  if (!admin) {
    return Response.json(
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY para registrar el pago." },
      { status: 500 },
    );
  }

  const sesion = await exigirUsuario(request);
  if (!sesion.supabase || !sesion.userId) {
    return Response.json({ error: sesion.error }, { status: 401 });
  }

  const cuerpo = (await request.json().catch(() => null)) as {
    paymentIntentId?: string;
    pedidoId?: string;
  } | null;
  const paymentIntentId = cuerpo?.paymentIntentId?.trim() ?? "";
  const pedidoIdBody = cuerpo?.pedidoId?.trim() ?? "";

  if (!paymentIntentId.startsWith("pi_")) {
    return Response.json({ error: "Falta el pago de Stripe." }, { status: 400 });
  }

  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  const pedidoId = intent.metadata?.pedido_id?.trim() ?? pedidoIdBody;
  if (!pedidoId) {
    return Response.json({ error: "No se pudo identificar el pedido." }, { status: 400 });
  }

  const { data: pedido, error: pedidoError } = await sesion.supabase
    .from("pedidos_domicilio")
    .select("id, cliente_id")
    .eq("id", pedidoId)
    .maybeSingle();

  if (pedidoError) {
    return Response.json({ error: pedidoError.message }, { status: 400 });
  }
  if (!pedido) {
    return Response.json({ error: "Pedido no encontrado." }, { status: 404 });
  }
  if (pedido.cliente_id !== sesion.userId) {
    return Response.json({ error: "No puedes confirmar este pago." }, { status: 403 });
  }

  const resultado = await sincronizarPagoTarjeta({
    admin,
    pedidoId,
    paymentIntent: intent,
    stripe,
  });

  if (resultado.error) {
    return Response.json({ error: resultado.error }, { status: 400 });
  }

  return Response.json({
    ok: true,
    pedidoId,
    monto: resultado.monto,
    paymentIntentId: resultado.paymentIntentId,
    reembolsado: "reembolsado" in resultado ? resultado.reembolsado : false,
    mensaje: "mensaje" in resultado ? resultado.mensaje : undefined,
  });
}