"use client";

import { FormularioPagoTarjeta } from "@/components/domicilio/FormularioPagoTarjeta";
import { PageShell } from "@/components/hoja-lenta/PageShell";
import { bannerOk, tarjetaClara } from "@/components/hoja-lenta/classes";
import { RequiereSesion } from "@/components/RequiereSesion";
import { folioDomicilioVisible, formatoMoneda } from "@/lib/domicilio/formato";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

function ContenidoPago({ session }: { session: Session }) {
  const params = useParams();
  const search = useSearchParams();
  const pedidoId = typeof params.pedidoId === "string" ? params.pedidoId : "";
  const stripeReturn = search.get("stripe_return") === "1";

  const supabase = getSupabaseBrowser()!;
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(
    stripeReturn ? "Si ya pagaste, actualiza o espera un momento." : null,
  );
  const [pedido, setPedido] = useState<{
    id: string;
    total: number | null;
    pago_estado: string;
    metodo_pago: string | null;
    venta_id: string;
    ventas: { folio: string | null } | null;
  } | null>(null);

  const recargar = useCallback(async () => {
    if (!pedidoId) {
      setError("Falta el identificador del pedido.");
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    const { data, error: qError } = await supabase
      .from("pedidos_domicilio")
      .select(
        "id, total, pago_estado, metodo_pago, venta_id, cliente_id, ventas ( folio )",
      )
      .eq("id", pedidoId)
      .maybeSingle();

    if (qError) {
      setError(qError.message);
      setPedido(null);
      setCargando(false);
      return;
    }
    if (!data) {
      setError("Pedido no encontrado.");
      setPedido(null);
      setCargando(false);
      return;
    }
    if (data.cliente_id !== session.user.id) {
      setError("Este pedido no es tuyo.");
      setPedido(null);
      setCargando(false);
      return;
    }
    const ventasRaw = data.ventas as { folio: string | null } | { folio: string | null }[] | null;
    const ventas = Array.isArray(ventasRaw) ? (ventasRaw[0] ?? null) : ventasRaw;
    setPedido({
      id: data.id,
      total: data.total,
      pago_estado: data.pago_estado,
      metodo_pago: data.metodo_pago,
      venta_id: data.venta_id,
      ventas,
    });
    setCargando(false);
    if (data.pago_estado === "pagado") {
      setMensaje("Este pedido ya está pagado. La cocina puede aceptarlo.");
    }
  }, [pedidoId, session.user.id, supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void recargar(), 0);
    return () => window.clearTimeout(t);
  }, [recargar]);

  const folio = pedido
    ? folioDomicilioVisible(pedido.ventas?.folio, pedido.venta_id)
    : "";

  const rutaRetorno = `/pedidos/pagar/${pedidoId}`;

  return (
    <PageShell
      eyebrow="Pedidos"
      title={
        <>
          Pago con <i className="text-lima not-italic">tarjeta</i>
        </>
      }
      titleCompact
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        {cargando ? <p className="text-[15px] text-salvia">Cargando pedido…</p> : null}
        {error ? (
          <p role="alert" className="text-[15px] text-naranja-texto">
            {error}
          </p>
        ) : null}
        {mensaje ? <p className={bannerOk}>{mensaje}</p> : null}

        {pedido && !error ? (
          <>
            <div className={`${tarjetaClara} text-[15px]`}>
              <p className="text-[13px] text-salvia">Pedido</p>
              <p className="font-serif text-[28px] text-tinta">{folio}</p>
              <p className="font-semibold">Total: {formatoMoneda(pedido.total ?? 0)}</p>
            </div>
            {pedido.metodo_pago !== "tarjeta" ? (
              <p className="text-salvia">Este pedido no usa pago con tarjeta.</p>
            ) : pedido.pago_estado === "pagado" ? (
              <Link
                href={process.env.NEXT_PUBLIC_HOST_TIENDA?.startsWith("http")
                  ? process.env.NEXT_PUBLIC_HOST_TIENDA
                  : `http://${process.env.NEXT_PUBLIC_HOST_TIENDA ?? "tienda.localhost:3000"}`}
                className="text-center text-[14px] font-semibold text-bosque underline"
              >
                Ir a la tienda
              </Link>
            ) : pedido.pago_estado === "pendiente" ? (
              <FormularioPagoTarjeta
                pedidoId={pedido.id}
                total={Number(pedido.total ?? 0)}
                rutaRetornoPago={rutaRetorno}
                onPagado={(texto) => {
                  setMensaje(texto);
                  void recargar();
                }}
              />
            ) : (
              <p className="text-salvia">Este pedido no admite pago en este momento.</p>
            )}
          </>
        ) : null}
      </div>
    </PageShell>
  );
}

export default function PagarPedidoPage() {
  return (
    <RequiereSesion>
      {(session) => <ContenidoPago session={session} />}
    </RequiereSesion>
  );
}