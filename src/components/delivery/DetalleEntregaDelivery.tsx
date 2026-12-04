"use client";

import { DeliveryPageShell } from "@/components/delivery/DeliveryPageShell";
import {
  bannerError,
  bannerOk,
  inputHoja,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import type { PedidoDeliveryFila } from "@/lib/delivery/tipos";
import {
  badgePago,
  enlaceMaps,
  enlaceTel,
  enlaceWhatsApp,
  folioDomicilioVisible,
  formatoMoneda,
} from "@/lib/domicilio/formato";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";

function mapearFila(fila: Record<string, unknown>): PedidoDeliveryFila {
  return {
    id: String(fila.id),
    venta_folio: (fila.venta_folio as string | null) ?? null,
    estado: String(fila.estado),
    nombre_contacto: (fila.nombre_contacto as string | null) ?? null,
    telefono: (fila.telefono as string | null) ?? null,
    calle: (fila.calle as string | null) ?? null,
    numero: (fila.numero as string | null) ?? null,
    colonia: (fila.colonia as string | null) ?? null,
    cp: (fila.cp as string | null) ?? null,
    referencias: (fila.referencias as string | null) ?? null,
    metodo_pago: (fila.metodo_pago as string | null) ?? null,
    pago_estado: String(fila.pago_estado),
    total: fila.total == null ? null : Number(fila.total),
    repartidor: (fila.repartidor as string | null) ?? null,
    en_camino_at: (fila.en_camino_at as string | null) ?? null,
  };
}

export function DetalleEntregaDelivery({ pedidoId }: { pedidoId: string }) {
  const supabase = getSupabaseBrowser();
  const router = useRouter();
  const [pedido, setPedido] = useState<PedidoDeliveryFila | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!supabase) return;
    setCargando(true);
    const { data, error: rpcError } = await supabase.rpc(
      "pedidos_delivery_obtener",
      { p_pedido_id: pedidoId },
    );

    if (rpcError) {
      setError(rpcError.message);
      setPedido(null);
    } else {
      const fila = (data ?? [])[0] as Record<string, unknown> | undefined;
      if (!fila) {
        setError("Pedido no disponible para delivery.");
        setPedido(null);
      } else {
        setError(null);
        setPedido(mapearFila(fila));
      }
    }
    setCargando(false);
  }, [pedidoId, supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  async function onConfirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setEnviando(true);
    setError(null);
    setExito(null);

    const { error: rpcError } = await supabase.rpc("delivery_confirmar_entrega", {
      p_pedido_id: pedidoId,
      p_codigo: codigo.trim().toUpperCase(),
    });

    setEnviando(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setExito("Entrega confirmada.");
    router.replace("/");
  }

  if (cargando) {
    return (
      <DeliveryPageShell title="Entrega">
        <p className="text-salvia">Cargando…</p>
      </DeliveryPageShell>
    );
  }

  if (!pedido) {
    return (
      <DeliveryPageShell title="Entrega">
        {error ? (
          <p role="alert" className={bannerError}>
            {error}
          </p>
        ) : null}
        <Link href="/" className="mt-4 inline-block text-bosque underline">
          Volver a entregas
        </Link>
      </DeliveryPageShell>
    );
  }

  const folio = folioDomicilioVisible(pedido.venta_folio, pedido.id);
  const pago = badgePago({
    metodo_pago: pedido.metodo_pago,
    pago_estado: pedido.pago_estado,
    total: pedido.total,
  });
  const direccion = [pedido.calle, pedido.numero, pedido.colonia, pedido.cp]
    .filter(Boolean)
    .join(", ");
  const tel = enlaceTel(pedido.telefono);
  const wa = enlaceWhatsApp(
    pedido.telefono,
    `Hola, soy repartidor de hoja lenta con tu pedido ${folio}.`,
  );

  return (
    <DeliveryPageShell title={folio}>
      <div className={tarjetaClara}>
        <p className="text-[13px] font-semibold uppercase tracking-[.12em] text-salvia">
          {pago.texto}
        </p>
        <p className="font-serif text-[28px]">{pedido.nombre_contacto ?? "Cliente"}</p>
        <p className="text-[15px] text-tinta">{direccion}</p>
        {pedido.referencias ? (
          <p className="text-[14px] text-salvia">Referencias: {pedido.referencias}</p>
        ) : null}
        <p className="font-serif text-[24px] text-bosque">
          {formatoMoneda(pedido.total ?? 0)}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {tel ? (
            <a
              href={tel}
              className="flex min-h-[48px] items-center justify-center rounded-full border border-borde px-4 text-[15px] font-semibold sm:py-2.5"
            >
              Llamar
            </a>
          ) : null}
          {wa ? (
            <a
              href={wa}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[48px] items-center justify-center rounded-full border border-borde px-4 text-[15px] font-semibold sm:py-2.5"
            >
              WhatsApp
            </a>
          ) : null}
          <a
            href={enlaceMaps(pedido)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[48px] items-center justify-center rounded-full bg-bosque px-4 text-[15px] font-semibold text-crema sm:py-2.5"
          >
            Mapa
          </a>
        </div>
      </div>

      <form
        id="form-confirmar-entrega"
        onSubmit={onConfirmar}
        className={`${tarjetaClara} mt-4 pb-24 sm:pb-0`}
      >
        <p className="font-semibold text-tinta">Código del cliente</p>
        <p className="text-[14px] text-salvia">
          Pide el código de 6 caracteres que aparece en su app al estar en camino.
        </p>
        <label className="mt-2 flex flex-col gap-2 text-[14px] text-salvia">
          Código
          <input
            type="text"
            autoComplete="off"
            inputMode="text"
            maxLength={6}
            className={`${inputHoja} font-mono uppercase tracking-[.2em]`}
            value={codigo}
            onChange={(e) =>
              setCodigo(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())
            }
            required
          />
        </label>
        {error ? (
          <p role="alert" className={`${bannerError} mt-3`}>
            {error}
          </p>
        ) : null}
        {exito ? (
          <p role="status" className={`${bannerOk} mt-3`}>
            {exito}
          </p>
        ) : null}
        <div className="mt-4 hidden flex-wrap gap-3 sm:flex">
          <button
            type="submit"
            disabled={enviando || codigo.length !== 6}
            className="min-h-[44px] rounded-full bg-lima px-6 text-[15px] font-bold text-bosque disabled:opacity-60"
          >
            {enviando ? "Confirmando…" : "Confirmar entregado"}
          </button>
          <Link
            href="/"
            className="min-h-[44px] rounded-full border border-borde px-6 py-2.5 text-[14px] font-semibold"
          >
            Volver
          </Link>
        </div>
      </form>

      <div
        className="fixed inset-x-0 z-30 flex flex-col gap-2 border-t border-borde bg-white px-4 py-3 sm:hidden"
        style={{
          bottom: "calc(3.25rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <button
          type="submit"
          form="form-confirmar-entrega"
          disabled={enviando || codigo.length !== 6}
          className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-lima text-[15px] font-bold text-bosque disabled:opacity-60"
        >
          {enviando ? "Confirmando…" : "Confirmar entregado"}
        </button>
        <Link
          href="/"
          className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-borde text-[14px] font-semibold"
        >
          Volver
        </Link>
      </div>
    </DeliveryPageShell>
  );
}