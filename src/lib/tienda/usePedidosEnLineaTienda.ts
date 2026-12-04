"use client";

import {
  HORARIO_TIENDA_PREDETERMINADO,
  type ConfigDomicilio,
} from "@/lib/domicilio/tipos";
import { getSupabaseBrowser } from "@/lib/supabase";
import { useCallback, useEffect, useState } from "react";

type Estado = {
  cargando: boolean;
  recibiendoPedidos: boolean;
  horarioTienda: string;
};

const INICIAL: Estado = {
  cargando: true,
  recibiendoPedidos: true,
  horarioTienda: HORARIO_TIENDA_PREDETERMINADO,
};

export function usePedidosEnLineaTienda(): Estado {
  const supabase = getSupabaseBrowser();
  const [estado, setEstado] = useState<Estado>(INICIAL);

  const cargar = useCallback(async () => {
    if (!supabase) {
      setEstado({
        cargando: false,
        recibiendoPedidos: false,
        horarioTienda: HORARIO_TIENDA_PREDETERMINADO,
      });
      return;
    }

    const { data } = await supabase
      .from("config_domicilio")
      .select("recibiendo_pedidos, horario_tienda_texto")
      .eq("id", 1)
      .maybeSingle();

    const fila = data as Pick<
      ConfigDomicilio,
      "recibiendo_pedidos" | "horario_tienda_texto"
    > | null;

    setEstado({
      cargando: false,
      recibiendoPedidos: fila?.recibiendo_pedidos ?? false,
      horarioTienda:
        fila?.horario_tienda_texto?.trim() || HORARIO_TIENDA_PREDETERMINADO,
    });
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  return estado;
}