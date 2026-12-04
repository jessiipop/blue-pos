"use client";

import type { ConfigDomicilio } from "@/lib/domicilio/tipos";
import { getSupabaseBrowser } from "@/lib/supabase";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export function ConfiguracionDomicilio() {
  const supabase = getSupabaseBrowser()!;
  const [form, setForm] = useState<ConfigDomicilio | null>(null);
  const [codigosTexto, setCodigosTexto] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from("config_domicilio")
      .select(
        "recibiendo_pedidos, horario_tienda_texto, costo_envio, pedido_minimo, tiempo_base_min, codigos_postales",
      )
      .eq("id", 1)
      .maybeSingle();

    setCargando(false);
    if (fetchError || !data) {
      setError(fetchError?.message ?? "No se encontró la configuración.");
      return;
    }

    const cfg: ConfigDomicilio = {
      recibiendo_pedidos: data.recibiendo_pedidos,
      horario_tienda_texto:
        (data.horario_tienda_texto as string | null)?.trim() ||
        "de 9:00 a 21:00, todos los días",
      costo_envio: data.costo_envio == null ? null : Number(data.costo_envio),
      pedido_minimo: data.pedido_minimo == null ? null : Number(data.pedido_minimo),
      tiempo_base_min: data.tiempo_base_min,
      codigos_postales: data.codigos_postales ?? [],
    };
    setForm(cfg);
    setCodigosTexto(cfg.codigos_postales.join("\n"));
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  async function guardar(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;

    setGuardando(true);
    setError(null);
    setMensaje(null);

    const codigos = codigosTexto
      .split(/[\n,]+/)
      .map((l) => l.trim())
      .filter(Boolean);

    const { error: upError } = await supabase
      .from("config_domicilio")
      .update({
        costo_envio: form.costo_envio,
        pedido_minimo: form.pedido_minimo,
        tiempo_base_min: form.tiempo_base_min,
        horario_tienda_texto: form.horario_tienda_texto.trim(),
        codigos_postales: codigos,
      })
      .eq("id", 1);

    setGuardando(false);
    if (upError) {
      setError(upError.message);
      return;
    }
    setMensaje("Configuración guardada.");
    setForm({ ...form, codigos_postales: codigos });
  }

  if (cargando) {
    return (
      <p role="status" className="text-sm text-muted">
        Cargando…
      </p>
    );
  }

  if (!form) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error ?? "Error al cargar."}
      </p>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <header>
        <Link href="/pedidos" className="text-sm font-medium text-[var(--cine-cta)]">
          ← Volver al tablero
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Configuración de domicilio</h1>
      </header>

      {error ? (
        <p role="alert" className="cine-banner-error px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p role="status" className="cine-banner-ok px-4 py-3 text-sm">
          {mensaje}
        </p>
      ) : null}

      <form onSubmit={(e) => void guardar(e)} className="cine-panel flex flex-col gap-4 px-5 py-5">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Horario de la tienda (texto para clientes)</span>
          <input
            type="text"
            className="rounded-lg border border-line bg-background px-3 py-2"
            value={form.horario_tienda_texto}
            onChange={(e) =>
              setForm({ ...form, horario_tienda_texto: e.target.value })
            }
            placeholder="de 9:00 a 21:00, todos los días"
          />
          <span className="text-xs text-muted">
            Se muestra en la tienda cuando «Pedidos en línea» está apagado en el
            tablero.
          </span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Costo de envío (MXN)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            className="rounded-lg border border-line bg-background px-3 py-2"
            value={form.costo_envio ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                costo_envio: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Pedido mínimo (MXN)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            className="rounded-lg border border-line bg-background px-3 py-2"
            value={form.pedido_minimo ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                pedido_minimo: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Tiempo base estimado (min)</span>
          <input
            type="number"
            min="1"
            className="rounded-lg border border-line bg-background px-3 py-2"
            value={form.tiempo_base_min}
            onChange={(e) =>
              setForm({ ...form, tiempo_base_min: Number(e.target.value) || 30 })
            }
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Códigos postales (uno por línea)</span>
          <textarea
            rows={6}
            className="rounded-lg border border-line bg-background px-3 py-2 font-mono text-xs"
            value={codigosTexto}
            onChange={(e) => setCodigosTexto(e.target.value)}
            placeholder={"06600\n01000"}
          />
          <span className="text-xs text-muted">
            Si la lista está vacía, no se valida el CP.
          </span>
        </label>

        <button
          type="submit"
          disabled={guardando}
          className="cine-btn-primary px-4 py-2 text-sm disabled:opacity-60"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </form>
    </div>
  );
}