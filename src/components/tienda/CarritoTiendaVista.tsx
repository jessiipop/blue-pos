"use client";

import { useCarritoTienda } from "@/context/CarritoTiendaContext";
import { TiendaPageShell } from "@/components/tienda/TiendaPageShell";
import {
  btnContorno,
  btnLima,
  btnPrincipal,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { TiendaCerradaPedidosEnLinea } from "@/components/tienda/TiendaCerradaPedidosEnLinea";
import { formatoMoneda } from "@/lib/domicilio/formato";
import { usePedidosEnLineaTienda } from "@/lib/tienda/usePedidosEnLineaTienda";
import Link from "next/link";

function BarraPagarMovil({
  subtotal,
  pedidosAbiertos,
}: {
  subtotal: number;
  pedidosAbiertos: boolean;
}) {
  return (
    <div
      className="fixed inset-x-0 z-30 flex items-center justify-between gap-3 border-t border-borde bg-white px-4 py-3 lg:hidden"
      style={{
        bottom: "calc(3.25rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div>
        <p className="text-[12px] text-salvia">Total</p>
        <p className="font-serif text-[24px] text-bosque">{formatoMoneda(subtotal)}</p>
      </div>
      {pedidosAbiertos ? (
        <Link href="/checkout" className={`${btnLima} min-h-[44px] shrink-0`}>
          Ir a pagar
        </Link>
      ) : (
        <span
          className={`${btnLima} pointer-events-none min-h-[44px] shrink-0 opacity-50`}
          aria-disabled
        >
          Cerrado hoy
        </span>
      )}
    </div>
  );
}

export function CarritoTiendaVista() {
  const { lineas, subtotal, actualizarCantidad, quitar, vaciar } =
    useCarritoTienda();
  const { cargando: cargandoApertura, recibiendoPedidos, horarioTienda } =
    usePedidosEnLineaTienda();

  return (
    <TiendaPageShell
      title={
        <>
          Tu <i className="text-lima not-italic">carrito</i>
        </>
      }
    >
      {lineas.length === 0 ? (
        <div className={`${tarjetaClara} max-w-lg text-center`}>
          <p className="text-[15px] text-salvia">El carrito está vacío.</p>
          <Link href="/" className={`${btnPrincipal} mt-4 inline-flex`}>
            Ver menú
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {!cargandoApertura && !recibiendoPedidos ? (
            <TiendaCerradaPedidosEnLinea
              horarioTienda={horarioTienda}
              className="w-full lg:col-span-2"
            />
          ) : null}
          <ul className="flex min-w-0 flex-1 flex-col gap-3">
            {lineas.map((l) => (
              <li key={l.productoId} className={tarjetaClara}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-serif text-[20px] text-tinta">{l.nombre}</p>
                    <p className="text-[13px] text-salvia">
                      {formatoMoneda(l.precioUnitario)} c/u
                    </p>
                  </div>
                  <p className="font-serif text-[22px] text-bosque">
                    {formatoMoneda(l.precioUnitario * l.cantidad)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[13px] text-salvia">
                    Cantidad
                    <input
                      type="number"
                      min={1}
                      value={l.cantidad}
                      onChange={(e) =>
                        actualizarCantidad(
                          l.productoId,
                          Number.parseInt(e.target.value, 10) || 0,
                        )
                      }
                      className="ml-2 h-[44px] w-20 rounded-full border border-borde px-3 text-center text-[15px]"
                    />
                  </label>
                  <button
                    type="button"
                    className={`${btnContorno} min-h-[44px] text-[14px]`}
                    onClick={() => quitar(l.productoId)}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <aside className={`${tarjetaClara} hidden w-full lg:block lg:max-w-sm`}>
            <p className="text-[13px] text-salvia">Subtotal</p>
            <p className="font-serif text-[34px] text-bosque">
              {formatoMoneda(subtotal)}
            </p>
            {recibiendoPedidos ? (
              <Link href="/checkout" className={`${btnLima} mt-4 w-full`}>
                Ir a pagar
              </Link>
            ) : (
              <p className="mt-4 text-[14px] text-salvia">
                Pedidos en línea cerrados por hoy.
              </p>
            )}
            <button
              type="button"
              className={`${btnContorno} mt-2 w-full`}
              onClick={vaciar}
            >
              Vaciar carrito
            </button>
          </aside>
          <div className="lg:hidden">
            <button
              type="button"
              className={`${btnContorno} w-full min-h-[44px]`}
              onClick={vaciar}
            >
              Vaciar carrito
            </button>
          </div>
          <BarraPagarMovil
            subtotal={subtotal}
            pedidosAbiertos={recibiendoPedidos}
          />
        </div>
      )}
    </TiendaPageShell>
  );
}