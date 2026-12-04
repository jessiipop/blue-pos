"use client";

import { FormularioPagoTarjeta } from "@/components/domicilio/FormularioPagoTarjeta";
import { TiendaPageShell } from "@/components/tienda/TiendaPageShell";
import { bannerOk, bannerError, tarjetaClara } from "@/components/hoja-lenta/classes";
import { folioDomicilioVisible, formatoMoneda } from "@/lib/domicilio/formato";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

type Props = {
  session: Session;
  pedidoId: string;
  stripeReturn: boolean;
};

export function PagoPedidoTienda({
  session: _session,
  pedidoId,
  stripeReturn,
}: Props) {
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
    estado: string;
    motivo_rechazo: string | null;
    venta_id: string;
    venta_folio: string | null;
  } | null>(null);

  const recargar = useCallback(async () => {
    if (!pedidoId) {
      setError("Falta el identificador del pedido.");
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("pedidos_cliente_obtener", {
      p_pedido_id: pedidoId,
    });

    if (rpcError) {
      setError(rpcError.message);
      setPedido(null);
      setCargando(false);
      return;
    }
    const fila = (data as Record<string, unknown>[] | null)?.[0];
    if (!fila) {
      setError("Pedido no encontrado.");
      setPedido(null);
      setCargando(false);
      return;
    }
    const estado = String(fila.estado);
    const pagoEstado = String(fila.pago_estado);
    const motivoRechazo = fila.motivo_rechazo as string | null;

    setPedido({
      id: String(fila.id),
      total: fila.total == null ? null : Number(fila.total),
      pago_estado: pagoEstado,
      metodo_pago: fila.metodo_pago as string | null,
      estado,
      motivo_rechazo: motivoRechazo,
      venta_id: String(fila.venta_id),
      venta_folio: (fila.venta_folio as string | null) ?? null,
    });
    setCargando(false);
    if (estado === "rechazado") {
      if (pagoEstado === "reembolsado") {
        setMensaje(
          motivoRechazo
            ? `La cocina rechazó este pedido (${motivoRechazo}). Si alcanzaste a pagar con tarjeta, el cargo fue reembolsado.`
            : "La cocina rechazó este pedido. Si pagaste con tarjeta, el cargo fue reembolsado.",
        );
      } else {
        setMensaje(null);
      }
    } else if (pagoEstado === "pagado") {
      setMensaje("Este pedido ya está pagado. La cocina puede aceptarlo.");
    }
  }, [pedidoId, supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void recargar(), 0);
    return () => window.clearTimeout(t);
  }, [recargar]);

  const folio = pedido
    ? pedido.venta_folio
      ? folioDomicilioVisible(pedido.venta_folio, pedido.venta_id)
      : "Pedido en proceso"
    : "";

  return (
    <TiendaPageShell
      title={
        <>
          Pago con <i className="text-lima not-italic">tarjeta</i>
        </>
      }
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
              <p className="font-semibold">
                Total: {formatoMoneda(pedido.total ?? 0)}
              </p>
            </div>
            {pedido.estado === "rechazado" ? (
              <p role="alert" className={bannerError}>
                {pedido.motivo_rechazo
                  ? `Pedido rechazado: ${pedido.motivo_rechazo}.`
                  : "Este pedido fue rechazado por la cocina."}
                {pedido.pago_estado === "reembolsado"
                  ? " El pago con tarjeta quedó reembolsado (puede tardar unos días en tu banco)."
                  : " No es posible pagar este pedido."}
              </p>
            ) : pedido.metodo_pago === "en_tienda" ? (
              <>
                <p className={bannerOk}>
                  Este pedido es para recoger en tienda. No hay cobro en línea: pagas
                  en mostrador al recogerlo (efectivo o tarjeta).
                </p>
                <Link
                  href="/mis-pedidos"
                  className="text-center text-[14px] font-semibold text-bosque underline"
                >
                  Ver mis pedidos
                </Link>
              </>
            ) : pedido.metodo_pago !== "tarjeta" ? (
              <p className="text-salvia">Este pedido no usa pago con tarjeta.</p>
            ) : pedido.pago_estado === "pagado" ? (
              <Link
                href="/mis-pedidos"
                className="text-center text-[14px] font-semibold text-bosque underline"
              >
                Ver mis pedidos
              </Link>
            ) : pedido.pago_estado === "pendiente" ? (
              <FormularioPagoTarjeta
                pedidoId={pedido.id}
                total={Number(pedido.total ?? 0)}
                rutaRetornoPago={`/pagar/${pedido.id}`}
                onPagado={(texto) => {
                  setMensaje(texto);
                  void recargar();
                }}
              />
            ) : (
              <p className="text-salvia">
                Este pedido no admite pago en este momento.
              </p>
            )}
          </>
        ) : null}
      </div>
    </TiendaPageShell>
  );
}