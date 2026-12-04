"use client";

import { TarjetaPedidoDomicilio } from "@/components/domicilio/TarjetaPedidoDomicilio";
import { bannerError, tarjetaClara } from "@/components/hoja-lenta/classes";
import { cargarColaRecogerMostrador } from "@/lib/mostrador/cargarColaRecoger";
import type { PedidoDomicilioFila } from "@/lib/domicilio/tipos";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useCallback, useEffect, useRef, useState } from "react";

const TIEMPO_BASE_MIN = 30;

function cifraDosDigitos(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

function reproducirAlertaBarra() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.value = 0.1;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
    void ctx.close();
  } catch {
    /* sin audio */
  }
}

function ColaVacia() {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto rounded-[22px] border-2 border-dashed border-borde px-3 py-4 text-center">
      <svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        aria-hidden
        className="text-salvia"
      >
        <path d="M6 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8z" />
        <path d="M18 10h1.5a2.5 2.5 0 0 1 0 5H18" />
        <path d="M4 20h12" />
      </svg>
      <p className="font-serif text-[20px] italic text-salvia sm:text-[22px]">
        Nadie en barra
      </p>
      <p className="max-w-full text-[11px] leading-snug text-salvia sm:max-w-[220px] sm:text-[12px]">
        Al marcar «Listo en barra» en cocina, el pedido aparece aquí.
      </p>
    </div>
  );
}

export function ColaRecogerMostrador() {
  const supabase = getSupabaseBrowser();
  const [pedidos, setPedidos] = useState<PedidoDomicilioFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const conteoPrevio = useRef<number | null>(null);

  const cargar = useCallback(async () => {
    if (!supabase) {
      setError("Faltan variables de Supabase.");
      setCargando(false);
      return;
    }
    const resultado = await cargarColaRecogerMostrador(supabase);
    if (resultado.error) {
      setError(resultado.error);
      setPedidos([]);
    } else {
      const n = resultado.data.length;
      if (conteoPrevio.current != null && n > conteoPrevio.current) {
        reproducirAlertaBarra();
      }
      conteoPrevio.current = n;
      setPedidos(resultado.data);
      setError(null);
    }
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  useEffect(() => {
    if (!supabase) return;

    const canal = supabase
      .channel("mostrador-cola-recoger")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos_domicilio" },
        () => {
          void cargar();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [supabase, cargar]);

  return (
    <section
      className={`${tarjetaClara} flex min-h-0 max-h-[min(36vh,280px)] flex-col gap-3 overflow-hidden sm:max-h-[min(42vh,360px)] lg:max-h-[min(52vh,520px)]`}
    >
      <div className="flex shrink-0 items-baseline justify-between gap-2">
        <h2 className="font-serif text-[22px] text-tinta">
          Por <i className="text-lima not-italic">recoger</i>
        </h2>
        <span className="font-serif text-[28px] leading-none text-bosque">
          {cifraDosDigitos(pedidos.length)}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {error ? (
          <p role="alert" className={`${bannerError} shrink-0`}>
            {error}
          </p>
        ) : null}

        {cargando ? (
          <p role="status" className="shrink-0 text-[14px] text-salvia">
            Cargando cola…
          </p>
        ) : pedidos.length === 0 ? (
          <ColaVacia />
        ) : (
          <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-0.5">
            {pedidos.map((p) => (
              <li key={p.id} className="shrink-0">
                <TarjetaPedidoDomicilio
                  pedido={p}
                  tiempoBaseMin={TIEMPO_BASE_MIN}
                  variant="mostrador_entrega"
                  onActualizado={() => void cargar()}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}