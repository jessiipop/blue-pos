"use client";

import {
  bannerError,
  bannerOk,
  btnContorno,
  btnLima,
  btnPrincipal,
  inputHoja,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { useCarritoMostrador } from "@/context/CarritoMostradorContext";
import { formatoMoneda } from "@/lib/domicilio/formato";
import { crearPedidoMostrador } from "@/lib/mostrador/crearPedidoMostrador";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useEffect, useMemo, useRef, useState } from "react";

type ModoCobro = null | "efectivo" | "tarjeta";

export function CarritoMostrador() {
  const supabase = getSupabaseBrowser();
  const { lineas, actualizarCantidad, quitar, vaciar, subtotal, totalArticulos } =
    useCarritoMostrador();

  const [modoCobro, setModoCobro] = useState<ModoCobro>(null);
  const [montoRecibido, setMontoRecibido] = useState("");
  const [nombreCliente, setNombreCliente] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoFlash, setAvisoFlash] = useState<string | null>(null);
  const avisoTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (avisoTimer.current) window.clearTimeout(avisoTimer.current);
    };
  }, []);

  const montoNum = useMemo(() => {
    const n = Number.parseFloat(montoRecibido.replace(",", "."));
    return Number.isFinite(n) ? n : NaN;
  }, [montoRecibido]);

  const cambio =
    Number.isFinite(montoNum) && montoNum >= subtotal ? montoNum - subtotal : null;

  async function cobrar(metodo: "efectivo" | "tarjeta") {
    if (!supabase || lineas.length === 0) return;
    setProcesando(true);
    setError(null);
    try {
      const resultado = await crearPedidoMostrador(supabase, {
        lineas,
        metodoPago: metodo,
        montoRecibido: metodo === "efectivo" ? montoNum : undefined,
        nombreContacto: nombreCliente.trim() || undefined,
      });
      vaciar();
      setModoCobro(null);
      setMontoRecibido("");
      setNombreCliente("");
      setAvisoFlash(`${resultado.folio} enviado a cocina.`);
      if (avisoTimer.current) window.clearTimeout(avisoTimer.current);
      avisoTimer.current = window.setTimeout(() => setAvisoFlash(null), 2800);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar el pedido.");
    } finally {
      setProcesando(false);
    }
  }

  return (
    <aside
      className={`${tarjetaClara} shrink-0 lg:max-h-none`}
      aria-label="Carrito"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-[26px] text-tinta">Carrito</h2>
        <span className="text-[13px] text-salvia">
          {totalArticulos} {totalArticulos === 1 ? "artículo" : "artículos"}
        </span>
      </div>

      <label className="flex flex-col gap-1 text-[13px] text-salvia">
        Nombre en ticket (opcional)
        <input
          type="text"
          className={inputHoja}
          value={nombreCliente}
          onChange={(e) => setNombreCliente(e.target.value)}
          placeholder="En local"
          disabled={procesando}
        />
      </label>

      {lineas.length === 0 ? (
        <p className="text-[15px] text-salvia">Toca un producto para agregarlo.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-[15px]">
          {lineas.map((l) => (
            <li
              key={l.productoId}
              className="flex flex-col gap-2 border-b border-borde-suave pb-2 last:border-0"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium leading-snug">{l.nombre}</span>
                <button
                  type="button"
                  className="shrink-0 text-[13px] text-naranja-texto underline"
                  onClick={() => quitar(l.productoId)}
                  disabled={procesando}
                >
                  Quitar
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Menos"
                    className={`${btnContorno} min-h-[44px] min-w-[44px] px-0`}
                    onClick={() => actualizarCantidad(l.productoId, l.cantidad - 1)}
                    disabled={procesando}
                  >
                    −
                  </button>
                  <span className="min-w-[2ch] text-center font-semibold">
                    {l.cantidad}
                  </span>
                  <button
                    type="button"
                    aria-label="Más"
                    className={`${btnContorno} min-h-[44px] min-w-[44px] px-0`}
                    onClick={() => actualizarCantidad(l.productoId, l.cantidad + 1)}
                    disabled={procesando}
                  >
                    +
                  </button>
                </div>
                <span className="font-serif text-[20px] text-bosque">
                  {formatoMoneda(l.precioUnitario * l.cantidad)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-baseline justify-between border-t border-borde pt-3">
        <span className="text-[13px] font-semibold uppercase tracking-[.14em] text-salvia">
          Total
        </span>
        <span className="font-serif text-[28px] text-tinta">
          {formatoMoneda(subtotal)}
        </span>
      </div>

      {avisoFlash ? (
        <p className={bannerOk} role="status" aria-live="polite">
          Pedido {avisoFlash}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={bannerError}>
          {error}
        </p>
      ) : null}

      {lineas.length > 0 ? (
        <div className="flex flex-col gap-2">
          {modoCobro === "efectivo" ? (
            <>
              <label className="flex flex-col gap-1 text-[13px] text-salvia">
                Monto recibido
                <input
                  type="text"
                  inputMode="decimal"
                  className={inputHoja}
                  value={montoRecibido}
                  onChange={(e) => setMontoRecibido(e.target.value)}
                  placeholder={formatoMoneda(subtotal)}
                  disabled={procesando}
                />
              </label>
              {cambio != null ? (
                <p className="text-[14px] text-tinta">
                  Cambio:{" "}
                  <span className="font-semibold">{formatoMoneda(cambio)}</span>
                </p>
              ) : null}
              <button
                type="button"
                disabled={
                  procesando ||
                  !Number.isFinite(montoNum) ||
                  montoNum < subtotal
                }
                className={`${btnLima} w-full`}
                onClick={() => void cobrar("efectivo")}
              >
                {procesando ? "Registrando…" : "Confirmar efectivo"}
              </button>
              <button
                type="button"
                className={`${btnContorno} w-full`}
                onClick={() => setModoCobro(null)}
                disabled={procesando}
              >
                Atrás
              </button>
            </>
          ) : modoCobro === "tarjeta" ? (
            <>
              <p className="text-[14px] text-salvia">
                Cobra el total en la terminal física y luego confirma aquí.
              </p>
              <button
                type="button"
                disabled={procesando}
                className={`${btnLima} w-full`}
                onClick={() => void cobrar("tarjeta")}
              >
                {procesando ? "Registrando…" : "Confirmar cobro en terminal"}
              </button>
              <button
                type="button"
                className={`${btnContorno} w-full`}
                onClick={() => setModoCobro(null)}
                disabled={procesando}
              >
                Atrás
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`${btnLima} w-full`}
                onClick={() => {
                  setModoCobro("efectivo");
                  setError(null);
                }}
                disabled={procesando}
              >
                Pago en efectivo
              </button>
              <button
                type="button"
                className={`${btnPrincipal} w-full`}
                onClick={() => {
                  setModoCobro("tarjeta");
                  setError(null);
                }}
                disabled={procesando}
              >
                Pago con tarjeta (terminal)
              </button>
              <button
                type="button"
                className={`${btnContorno} w-full`}
                onClick={() => vaciar()}
                disabled={procesando}
              >
                Vaciar carrito
              </button>
            </>
          )}
        </div>
      ) : null}
    </aside>
  );
}