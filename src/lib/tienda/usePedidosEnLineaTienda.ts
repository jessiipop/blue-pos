"use client";

import { cargarConfigDomicilio } from "@/lib/domicilio/cargarConfigDomicilio";
import { HORARIO_TIENDA_PREDETERMINADO } from "@/lib/domicilio/tipos";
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

    const { config } = await cargarConfigDomicilio(supabase);

    setEstado({
      cargando: false,
      recibiendoPedidos: config?.recibiendo_pedidos ?? false,
      horarioTienda: config?.horario_tienda_texto ?? HORARIO_TIENDA_PREDETERMINADO,
    });
  }, [supabase]);

  useEffect(() => {
    const t = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(t);
  }, [cargar]);

  return estado;
}