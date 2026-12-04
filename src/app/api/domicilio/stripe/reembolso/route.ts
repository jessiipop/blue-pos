import { getStripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { exigirPersonal } from "@/lib/supabase-servidor";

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
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY para registrar el reembolso." },
      { status: 500 },
    );
  }

  const sesion = await exigirPersonal(request);
  if (!sesion.supabase) {
    return Response.json({ error: sesion.error }, { status: 401 });
  }

  const cuerpo = (await request.json().catch(() => null)) as { pedidoId?: string } | null;
  const pedidoId = cuerpo?.pedidoId?.trim() ?? "";
  if (!pedidoId) {
    return Response.json({ error: "Falta el pedido." }, { status: 400 });
  }

  const { data: pedido, error: pedidoError } = await sesion.supabase
    .from("pedidos_domicilio")
    .select("id, metodo_pago, pago_estado, stripe_payment_intent_id")
    .eq("id", pedidoId)
    .maybeSingle();

  if (pedidoError) {
    return Response.json({ error: pedidoError.message }, { status: 400 });
  }
  if (!pedido) {
    return Response.json({ error: "Pedido no encontrado." }, { status: 404 });
  }
  if (pedido.metodo_pago !== "tarjeta") {
    return Response.json({ error: "El pedido no es de tarjeta." }, { status: 400 });
  }
  if (pedido.pago_estado === "reembolsado") {
    return Response.json({ ok: true, yaReembolsado: true });
  }
  if (pedido.pago_estado !== "pagado") {
    return Response.json({ error: "El pedido no tiene un pago que reembolsar." }, { status: 400 });
  }
  if (!pedido.stripe_payment_intent_id) {
    return Response.json({ error: "No hay referencia de Stripe en el pedido." }, { status: 400 });
  }

  try {
    await stripe.refunds.create({
      payment_intent: pedido.stripe_payment_intent_id,
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "Stripe no pudo reembolsar.";
    return Response.json({ error: mensaje }, { status: 502 });
  }

  const { error: rpcError } = await admin.rpc("domicilio_marcar_reembolso", {
    p_pedido_id: pedidoId,
  });

  if (rpcError) {
    return Response.json(
      {
        error: `Stripe reembolsó pero la base no se actualizó: ${rpcError.message}`,
      },
      { status: 409 },
    );
  }

  return Response.json({ ok: true });
}