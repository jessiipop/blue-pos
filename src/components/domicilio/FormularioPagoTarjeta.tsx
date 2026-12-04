"use client";

import { btnPrincipal, bannerError, inputHoja, tarjetaClara } from "@/components/hoja-lenta/classes";
import { formatoMoneda } from "@/lib/domicilio/formato";
import { tokenDeSesion } from "@/lib/domicilio/token-sesion";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { useEffect, useState } from "react";

const clavePublica = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() ?? "";
const stripePromise = clavePublica ? loadStripe(clavePublica) : null;

export function FormularioPagoTarjeta({
  pedidoId,
  total,
  disabled,
  rutaRetornoPago,
  onPagado,
}: {
  pedidoId: string;
  total: number;
  disabled?: boolean;
  /** Ruta en el mismo host (tienda: `/pagar/...`, POS: `/pedidos/pagar/...`). */
  rutaRetornoPago?: string;
  onPagado: (mensaje: string) => void;
}) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    void (async () => {
      if (!clavePublica) {
        if (activo) {
          setError("Falta NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY en .env.local.");
        }
        return;
      }
      const token = await tokenDeSesion();
      const respuesta = await fetch("/api/domicilio/stripe/payment-intent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ pedidoId }),
      });
      const cuerpo = (await respuesta.json().catch(() => null)) as {
        clientSecret?: string;
        error?: string;
        sincronizado?: boolean;
        mensaje?: string;
      } | null;
      if (!activo) return;
      if (cuerpo?.sincronizado && cuerpo.mensaje) {
        onPagado(cuerpo.mensaje);
        return;
      }
      if (!respuesta.ok || !cuerpo?.clientSecret) {
        setError(cuerpo?.error ?? "No se pudo preparar el cobro con tarjeta.");
        return;
      }
      setClientSecret(cuerpo.clientSecret);
    })();
    return () => {
      activo = false;
    };
  }, [pedidoId]);

  if (error) {
    return (
      <p role="alert" className={bannerError}>
        {error}
      </p>
    );
  }
  if (!clientSecret || !stripePromise) {
    return <p className="text-[13px] text-salvia">Preparando el formulario de tarjeta…</p>;
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: { theme: "stripe" },
      }}
    >
      <PagoPedido
        pedidoId={pedidoId}
        total={total}
        disabled={disabled}
        rutaRetornoPago={rutaRetornoPago}
        onPagado={onPagado}
      />
    </Elements>
  );
}

function PagoPedido({
  pedidoId,
  total,
  disabled,
  rutaRetornoPago,
  onPagado,
}: {
  pedidoId: string;
  total: number;
  disabled?: boolean;
  rutaRetornoPago?: string;
  onPagado: (mensaje: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [correo, setCorreo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pagar() {
    if (!stripe || !elements) return;
    const email = correo.trim();
    if (!email.includes("@") || !email.includes(".")) {
      setError("Escribe un correo. Stripe lo pide para el recibo.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const origin = window.location.origin;
      const ruta =
        rutaRetornoPago?.trim() || `/pedidos/pagar/${pedidoId}`;
      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          receipt_email: email,
          return_url: `${origin}${ruta}?stripe_return=1`,
        },
        redirect: "if_required",
      });
      if (confirmError) {
        setError(confirmError.message ?? "No se pudo cobrar con tarjeta.");
        return;
      }
      const piId = paymentIntent?.id;
      if (!piId) {
        setError("Stripe no devolvió la referencia del pago.");
        return;
      }
      const token = await tokenDeSesion();
      const respuesta = await fetch("/api/domicilio/stripe/confirmar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ paymentIntentId: piId, pedidoId }),
      });
      const cuerpo = (await respuesta.json().catch(() => null)) as {
        error?: string;
        mensaje?: string;
        reembolsado?: boolean;
      } | null;
      if (!respuesta.ok) {
        setError(cuerpo?.error ?? "Stripe cobró, pero el pedido no se pudo actualizar.");
        return;
      }
      if (cuerpo?.mensaje) {
        onPagado(cuerpo.mensaje);
        return;
      }
      onPagado(`Pago registrado por ${formatoMoneda(total)}. La cocina verá el pedido como pagado.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cobrar con tarjeta.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={`${tarjetaClara} gap-4`}>
      <p className="font-serif text-[26px] text-tinta">{formatoMoneda(total)}</p>
      <label className="flex flex-col gap-1 text-[13px] font-semibold text-tinta">
        Correo para el recibo
        <input
          type="email"
          name="correo"
          autoComplete="email"
          inputMode="email"
          placeholder="cliente@correo.com"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          className={inputHoja}
        />
      </label>
      <PaymentElement
        options={{
          wallets: { applePay: "never", googlePay: "never" },
        }}
      />
      <p className="text-[12px] text-salvia">
        El IVA va incluido en el precio. El recibo de Stripe no sustituye un CFDI.
      </p>
      {error ? (
        <p role="alert" className={bannerError}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        disabled={disabled || enviando || !stripe}
        onClick={() => void pagar()}
        className={`${btnPrincipal} w-full`}
      >
        {enviando ? "Procesando…" : "Pagar con tarjeta"}
      </button>
    </div>
  );
}