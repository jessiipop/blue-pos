"use client";

import { useCarritoTienda } from "@/context/CarritoTiendaContext";
import { TiendaPageShell } from "@/components/tienda/TiendaPageShell";
import {
  bannerError,
  btnLima,
  chipBase,
  inputHoja,
  tarjetaClara,
} from "@/components/hoja-lenta/classes";
import { TiendaCerradaPedidosEnLinea } from "@/components/tienda/TiendaCerradaPedidosEnLinea";
import type { ConfigDomicilio } from "@/lib/domicilio/tipos";
import { formatoMoneda } from "@/lib/domicilio/formato";
import { usePedidosEnLineaTienda } from "@/lib/tienda/usePedidosEnLineaTienda";
import type { MetodoPagoTienda, TipoEntregaTienda } from "@/lib/tienda/tipos";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

export function CheckoutTienda() {
  const router = useRouter();
  const supabase = getSupabaseBrowser();
  const { lineas, subtotal, vaciar } = useCarritoTienda();
  const {
    cargando: cargandoApertura,
    recibiendoPedidos,
    horarioTienda,
  } = usePedidosEnLineaTienda();

  const [config, setConfig] = useState<ConfigDomicilio | null>(null);
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntregaTienda>("envio");
  const [metodoPago, setMetodoPago] = useState<MetodoPagoTienda>("tarjeta");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [calle, setCalle] = useState("");
  const [numero, setNumero] = useState("");
  const [colonia, setColonia] = useState("");
  const [cp, setCp] = useState("");
  const [referencias, setReferencias] = useState("");
  const [notas, setNotas] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargarConfig = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from("config_domicilio")
      .select(
        "recibiendo_pedidos, horario_tienda_texto, costo_envio, pedido_minimo, tiempo_base_min, codigos_postales",
      )
      .eq("id", 1)
      .maybeSingle();
    if (data) {
      setConfig(data as ConfigDomicilio);
    }
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargarConfig(), 0);
    return () => window.clearTimeout(t);
  }, [cargarConfig]);

  const costoEnvio =
    tipoEntrega === "envio" ? Number(config?.costo_envio ?? 0) : 0;
  const total = subtotal + costoEnvio;

  const pedidoMinimo = useMemo(() => {
    const min = config?.pedido_minimo;
    if (min == null) return null;
    if (subtotal < min) {
      return `El subtotal debe ser al menos ${formatoMoneda(min)}.`;
    }
    return null;
  }, [config?.pedido_minimo, subtotal]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!supabase || lineas.length === 0) return;

    if (!config?.recibiendo_pedidos) {
      setError(
        `Cerramos pedidos en línea por hoy. Vuelve en el horario de la tienda: ${horarioTienda}.`,
      );
      return;
    }
    if (pedidoMinimo) {
      setError(pedidoMinimo);
      return;
    }

    setEnviando(true);
    setError(null);

    const metodo_pago =
      tipoEntrega === "envio" ? "tarjeta" : metodoPago;

    const items = lineas.map((l) => ({
      producto_id: l.productoId,
      cantidad: l.cantidad,
    }));

    const contacto = {
      nombre_contacto: nombre.trim(),
      telefono: telefono.trim(),
      calle: tipoEntrega === "envio" ? calle.trim() : null,
      numero: tipoEntrega === "envio" ? numero.trim() : null,
      colonia: tipoEntrega === "envio" ? colonia.trim() : null,
      cp: tipoEntrega === "envio" ? cp.trim() : null,
      referencias: referencias.trim() || null,
      notas: notas.trim() || null,
    };

    const { data: pedidoId, error: rpcError } = await supabase.rpc(
      "crear_pedido_cliente",
      {
        items,
        contacto,
        metodo_pago,
        tipo_entrega: tipoEntrega,
        paga_con: null,
      },
    );

    if (rpcError) {
      setError(rpcError.message);
      setEnviando(false);
      return;
    }

    vaciar();

    if (metodo_pago === "tarjeta") {
      router.push(`/pagar/${pedidoId}`);
    } else {
      router.push("/mis-pedidos");
    }
    setEnviando(false);
  }

  if (lineas.length === 0) {
    return (
      <TiendaPageShell
        title={
          <>
            <i className="text-lima not-italic">Checkout</i>
          </>
        }
      >
        <p className="text-salvia">Agrega productos antes de pagar.</p>
        <Link href="/" className={`${btnLima} mt-4 inline-flex`}>
          Ver menú
        </Link>
      </TiendaPageShell>
    );
  }

  const chipEntrega = (tipo: TipoEntregaTienda, label: string) => (
    <button
      key={tipo}
      type="button"
      aria-pressed={tipoEntrega === tipo}
      onClick={() => {
        setTipoEntrega(tipo);
        if (tipo === "envio") {
          setMetodoPago("tarjeta");
        }
      }}
      className={
        tipoEntrega === tipo
          ? `${chipBase} bg-lima text-bosque`
          : `${chipBase} border border-borde bg-white text-tinta`
      }
    >
      {label}
    </button>
  );

  const chipPago = (metodo: MetodoPagoTienda, label: string) => (
    <button
      key={metodo}
      type="button"
      aria-pressed={metodoPago === metodo}
      onClick={() => setMetodoPago(metodo)}
      className={
        metodoPago === metodo
          ? `${chipBase} bg-lima text-bosque`
          : `${chipBase} border border-borde bg-white text-tinta`
      }
    >
      {label}
    </button>
  );

  const infoPago = (() => {
    if (tipoEntrega === "envio") {
      return (
        <>
          <p className="font-semibold text-tinta">Pago con tarjeta en línea</p>
          <p className="mt-1">
            Al confirmar te llevamos al formulario seguro para pagar el envío.
          </p>
        </>
      );
    }
    if (metodoPago === "tarjeta") {
      return (
        <>
          <p className="font-semibold text-tinta">Pago con tarjeta en línea</p>
          <p className="mt-1">
            Pagas ahora y solo recoges tu pedido cuando esté listo en el local.
          </p>
        </>
      );
    }
    return (
      <>
        <p className="font-semibold text-tinta">Pagas al recoger en el local</p>
        <p className="mt-1">
          No cobramos ahora. En mostrador podrás pagar en efectivo o con tarjeta.
        </p>
      </>
    );
  })();

  const textoSubmit =
    tipoEntrega === "envio" || metodoPago === "tarjeta"
      ? "Confirmar y pagar"
      : "Confirmar pedido";

  if (!cargandoApertura && !recibiendoPedidos) {
    return (
      <TiendaPageShell
        title={
          <>
            <i className="text-lima not-italic">Checkout</i>
          </>
        }
      >
        <TiendaCerradaPedidosEnLinea horarioTienda={horarioTienda} />
        <Link href="/" className={`${btnLima} mt-6 inline-flex`}>
          Volver al menú
        </Link>
      </TiendaPageShell>
    );
  }

  return (
    <TiendaPageShell
      title={
        <>
          <i className="text-lima not-italic">Checkout</i>
        </>
      }
    >
      <form
        id="form-checkout-tienda"
        onSubmit={(e) => void onSubmit(e)}
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]"
      >
        <aside className={`${tarjetaClara} order-first h-fit lg:order-2`}>
          <p className="text-[13px] text-salvia">Resumen</p>
          <ul className="text-[14px] text-tinta">
            {lineas.map((l) => (
              <li key={l.productoId}>
                {l.cantidad}× {l.nombre}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-salvia">
            Subtotal {formatoMoneda(subtotal)}
            {costoEnvio > 0 ? (
              <span className="block">Envío {formatoMoneda(costoEnvio)}</span>
            ) : null}
          </p>
          <p className="mt-2 font-serif text-[28px]">{formatoMoneda(total)}</p>
        </aside>

        <div className="order-2 flex flex-col gap-5 lg:order-1">
          <div className="flex flex-wrap gap-2">
            {chipEntrega("envio", "Envío a domicilio")}
            {chipEntrega("recoger", "Recoger en tienda")}
          </div>

          {tipoEntrega === "recoger" ? (
            <div className="flex flex-wrap gap-2">
              {chipPago("tarjeta", "Pagar con tarjeta en línea")}
              {chipPago("en_tienda", "Pagar en el local")}
            </div>
          ) : null}

          <div
            className={`rounded-[28px] border p-4 text-[14px] ${
              tipoEntrega === "recoger"
                ? "border-lima bg-lima-suave text-lima-oscuro"
                : "border-borde bg-white text-salvia"
            }`}
          >
            {infoPago}
          </div>

          <label className="flex flex-col gap-1 text-[13px] text-salvia">
            Nombre
            <input
              className={inputHoja}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-salvia">
            Teléfono
            <input
              className={inputHoja}
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              required
            />
          </label>

          {tipoEntrega === "envio" ? (
            <>
              <label className="flex flex-col gap-1 text-[13px] text-salvia">
                Calle
                <input
                  className={inputHoja}
                  value={calle}
                  onChange={(e) => setCalle(e.target.value)}
                  required
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[13px] text-salvia">
                  Número
                  <input
                    className={inputHoja}
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1 text-[13px] text-salvia">
                  C.P.
                  <input
                    className={inputHoja}
                    value={cp}
                    onChange={(e) => setCp(e.target.value)}
                    required
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-[13px] text-salvia">
                Colonia
                <input
                  className={inputHoja}
                  value={colonia}
                  onChange={(e) => setColonia(e.target.value)}
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-[13px] text-salvia">
                Referencias
                <input
                  className={inputHoja}
                  value={referencias}
                  onChange={(e) => setReferencias(e.target.value)}
                />
              </label>
            </>
          ) : null}

          <label className="flex flex-col gap-1 text-[13px] text-salvia">
            Notas del pedido
            <input
              className={inputHoja}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          </label>

          {error ? <p className={bannerError}>{error}</p> : null}

          <button
            type="submit"
            className={`${btnLima} hidden min-h-[44px] lg:flex`}
            disabled={enviando}
          >
            {enviando ? "Enviando pedido…" : textoSubmit}
          </button>
        </div>
      </form>

      <div
        className="fixed inset-x-0 z-30 flex items-center justify-between gap-3 border-t border-borde bg-white px-4 py-3 lg:hidden"
        style={{
          bottom: "calc(3.25rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div className="min-w-0">
          <p className="text-[12px] text-salvia">Total</p>
          <p className="font-serif text-[24px] text-bosque">{formatoMoneda(total)}</p>
        </div>
        <button
          type="submit"
          form="form-checkout-tienda"
          className={`${btnLima} min-h-[44px] shrink-0`}
          disabled={enviando}
        >
          {enviando
            ? "Enviando…"
            : textoSubmit === "Confirmar pedido"
              ? "Confirmar"
              : "Pagar"}
        </button>
      </div>
    </TiendaPageShell>
  );
}