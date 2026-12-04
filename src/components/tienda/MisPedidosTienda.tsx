"use client";

import { TiendaPageShell } from "@/components/tienda/TiendaPageShell";
import { badgeBase, tarjetaClara } from "@/components/hoja-lenta/classes";
import {
  badgeEntrega,
  folioDomicilioVisible,
  formatoMoneda,
} from "@/lib/domicilio/formato";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type PedidoResumen = {
  id: string;
  venta_id: string;
  venta_folio: string | null;
  estado: string;
  tipo_entrega: string;
  pago_estado: string;
  metodo_pago: string | null;
  total: number | null;
  created_at: string;
  codigo_entrega: string | null;
};

export function MisPedidosTienda() {
  const supabase = getSupabaseBrowser();
  const [pedidos, setPedidos] = useState<PedidoResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!supabase) return;
    setCargando(true);
    const { data, error: rpcError } = await supabase.rpc("pedidos_cliente_lista");

    if (rpcError) {
      setError(rpcError.message);
      setPedidos([]);
    } else {
      setPedidos(
        (data ?? []).map((fila: Record<string, unknown>) => ({
          id: String(fila.id),
          venta_id: String(fila.venta_id),
          venta_folio: (fila.venta_folio as string | null) ?? null,
          estado: String(fila.estado),
          tipo_entrega: String(fila.tipo_entrega ?? "envio"),
          pago_estado: String(fila.pago_estado),
          metodo_pago: fila.metodo_pago as string | null,
          total: fila.total == null ? null : Number(fila.total),
          created_at: String(fila.created_at),
          codigo_entrega: (fila.codigo_entrega as string | null) ?? null,
        })),
      );
    }
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  return (
    <TiendaPageShell
      title={
        <>
          Mis <i className="text-lima not-italic">pedidos</i>
        </>
      }
    >
      {cargando ? <p className="text-salvia">Cargando…</p> : null}
      {error ? (
        <p role="alert" className="text-naranja-texto">
          {error}
        </p>
      ) : null}
      {!cargando && pedidos.length === 0 ? (
        <p className="text-salvia">Aún no tienes pedidos.</p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {pedidos.map((p) => {
          const folio = p.venta_folio
            ? folioDomicilioVisible(p.venta_folio, p.venta_id)
            : null;
          const pendienteTarjeta =
            p.metodo_pago === "tarjeta" && p.pago_estado === "pendiente";
          return (
            <li key={p.id} className={tarjetaClara}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-serif text-[22px]">
                    {folio ?? "Pedido en proceso"}
                  </p>
                  <p className="text-[13px] text-salvia">
                    {new Date(p.created_at).toLocaleString("es-MX")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`${badgeBase} ${
                      badgeEntrega(p.tipo_entrega === "recoger" ? "recoger" : "envio")
                        .clase
                    }`}
                  >
                    {badgeEntrega(p.tipo_entrega === "recoger" ? "recoger" : "envio")
                      .texto}
                  </span>
                  <span className={`${badgeBase} bg-crema text-tinta ring-1 ring-borde`}>
                    {p.estado.replaceAll("_", " ")}
                  </span>
                </div>
              </div>
              <p className="font-serif text-[22px] text-bosque">
                {formatoMoneda(p.total ?? 0)}
              </p>
              {pendienteTarjeta ? (
                <Link
                  href={`/pagar/${p.id}`}
                  className="text-[14px] font-semibold text-bosque underline"
                >
                  Completar pago con tarjeta
                </Link>
              ) : p.metodo_pago === "en_tienda" && p.pago_estado === "pendiente" ? (
                <p className="text-[14px] text-salvia">
                  Pagas al recoger en el local (efectivo o tarjeta en mostrador).
                </p>
              ) : null}
              {p.tipo_entrega === "envio" &&
              p.estado === "en_camino" &&
              p.codigo_entrega ? (
                <div className="rounded-[28px] border border-borde bg-lima-suave px-4 py-3">
                  <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-bosque">
                    Código para el repartidor
                  </p>
                  <p className="mt-1 font-serif text-[32px] tracking-[.15em] text-bosque">
                    {p.codigo_entrega}
                  </p>
                  <p className="text-[13px] text-salvia">
                    Muéstralo al repartidor al recibir tu pedido.
                  </p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </TiendaPageShell>
  );
}