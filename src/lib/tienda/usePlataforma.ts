"use client";

import type { Plataforma } from "@/lib/plataforma";
import { useEffect, useState } from "react";

function leerPlataformaCookie(): Plataforma | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)hl-plataforma=([^;]+)/);
  const valor = match?.[1];
  if (valor === "tienda" || valor === "pos" || valor === "delivery") {
    return valor;
  }
  return null;
}

export function usePlataforma(): Plataforma {
  const [plataforma, setPlataforma] = useState<Plataforma>("pos");

  useEffect(() => {
    const fromCookie = leerPlataformaCookie();
    if (fromCookie) {
      setPlataforma(fromCookie);
    }
  }, []);

  return plataforma;
}