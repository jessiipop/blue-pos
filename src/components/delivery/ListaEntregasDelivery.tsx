"use client";

import { DeliveryPageShell } from "@/components/delivery/DeliveryPageShell";
import { badgeBase, tarjetaClara } from "@/components/hoja-lenta/classes";
import type { PedidoDeliveryFila } from "@/lib/delivery/tipos";
import {
  badgePago,
  enlaceMaps,
  folioDomicilioVisible,
  formatoHora,
  formatoMoneda,
} from "@/lib/domicilio/formato";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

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

export function ListaEntregasDelivery() {
  const supabase = getSupabaseBrowser();
  const [pedidos, setPedidos] = useState<PedidoDeliveryFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!supabase) return;
    setCargando(true);
    const { data, error: rpcError } = await supabase.rpc(
      "pedidos_delivery_lista_activos",
    );

    if (rpcError) {
      const hint =
        rpcError.code === "PGRST202" ||
        rpcError.message.includes("pedidos_delivery_lista")
          ? " Aplica la migración delivery_repartidor en Supabase."
          : "";
      setError(`${rpcError.message}${hint}`);
      setPedidos([]);
    } else {
      setError(null);
      setPedidos(
        (data ?? []).map((fila: Record<string, unknown>) => mapearFila(fila)),
      );
    }
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  useEffect(() => {
    const id = window.setInterval(() => void cargar(), 25_000);
    return () => window.clearInterval(id);
  }, [cargar]);

  return (
    <DeliveryPageShell
      title={
        <>
          Por <i className="text-lima not-italic">entregar</i>
        </>
      }
    >
      {cargando ? <p className="text-salvia">Cargando entregas…</p> : null}
      {error ? (
        <p role="alert" className="text-naranja-texto">
          {error}
        </p>
      ) : null}
      {!cargando && !error && pedidos.length === 0 ? (
        <p className="text-salvia">No hay envíos activos en este momento.</p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {pedidos.map((p) => {
          const folio = folioDomicilioVisible(p.venta_folio, p.id);
          const pago = badgePago({
            metodo_pago: p.metodo_pago,
            pago_estado: p.pago_estado,
            total: p.total,
          });
          const direccion = [p.calle, p.numero, p.colonia, p.cp]
            .filter(Boolean)
            .join(", ");
          return (
            <li key={p.id} className={tarjetaClara}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-serif text-[22px]">{folio}</p>
                  {p.en_camino_at ? (
                    <p className="text-[13px] text-salvia">
                      En camino desde {formatoHora(p.en_camino_at)}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`${badgeBase} ${
                    pago.variante === "pagado"
                      ? "bg-lima-suave text-bosque"
                      : "bg-naranja-suave text-naranja-texto"
                  }`}
                >
                  {pago.texto}
                </span>
              </div>
              <p className="font-semibold text-tinta">
                {p.nombre_contacto ?? "Sin nombre"}
              </p>
              <p className="text-[14px] text-salvia">{direccion || "Sin dirección"}</p>
              <p className="font-serif text-[20px] text-bosque">
                {formatoMoneda(p.total ?? 0)}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
                <Link
                  href={`/entrega/${p.id}`}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-bosque px-5 text-[15px] font-semibold text-crema sm:w-auto sm:py-2.5"
                >
                  Ver y confirmar
                </Link>
                <a
                  href={enlaceMaps(p)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[48px] w-full items-center justify-center rounded-full border border-borde px-5 text-[15px] font-semibold text-tinta sm:w-auto sm:py-2.5"
                >
                  Abrir mapa
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </DeliveryPageShell>
  );
}