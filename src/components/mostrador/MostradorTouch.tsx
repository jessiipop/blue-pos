"use client";

import { CarritoMostrador } from "@/components/mostrador/CarritoMostrador";
import { ColaRecogerMostrador } from "@/components/mostrador/ColaRecogerMostrador";
import { MenuMostrador } from "@/components/mostrador/MenuMostrador";
import { CarritoMostradorProvider } from "@/context/CarritoMostradorContext";
import { cargarCatalogoMostrador } from "@/lib/mostrador/cargarCatalogoMostrador";
import type { ProductoCatalogoMostrador } from "@/lib/mostrador/tipos";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useCallback, useEffect, useState } from "react";

export function MostradorTouch() {
  const supabase = getSupabaseBrowser();
  const [productos, setProductos] = useState<ProductoCatalogoMostrador[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!supabase) {
      setError("Faltan variables de Supabase.");
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    const resultado = await cargarCatalogoMostrador(supabase);
    if (resultado.error) {
      setError(resultado.error);
      setProductos([]);
    } else {
      setProductos(resultado.data);
    }
    setCargando(false);
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  return (
    <CarritoMostradorProvider>
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <CarritoMostrador />
          <ColaRecogerMostrador />
        </div>
        <div className="min-w-0">
          <MenuMostrador productos={productos} cargando={cargando} error={error} />
        </div>
      </div>
    </CarritoMostradorProvider>
  );
}