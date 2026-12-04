"use client";

import type { LineaCarritoMostrador } from "@/lib/mostrador/tipos";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type CarritoMostradorContextValue = {
  lineas: LineaCarritoMostrador[];
  agregar: (linea: Omit<LineaCarritoMostrador, "cantidad">, cantidad?: number) => void;
  actualizarCantidad: (productoId: string, cantidad: number) => void;
  quitar: (productoId: string) => void;
  vaciar: () => void;
  subtotal: number;
  totalArticulos: number;
};

const CarritoMostradorContext = createContext<CarritoMostradorContextValue | null>(
  null,
);

export function CarritoMostradorProvider({ children }: { children: ReactNode }) {
  const [lineas, setLineas] = useState<LineaCarritoMostrador[]>([]);

  const agregar = useCallback(
    (linea: Omit<LineaCarritoMostrador, "cantidad">, cantidad = 1) => {
      const qty = Math.max(1, Math.floor(cantidad));
      setLineas((prev) => {
        const idx = prev.findIndex((l) => l.productoId === linea.productoId);
        if (idx < 0) {
          return [...prev, { ...linea, cantidad: qty }];
        }
        const copia = [...prev];
        copia[idx] = {
          ...copia[idx]!,
          cantidad: copia[idx]!.cantidad + qty,
        };
        return copia;
      });
    },
    [],
  );

  const actualizarCantidad = useCallback((productoId: string, cantidad: number) => {
    const qty = Math.floor(cantidad);
    setLineas((prev) => {
      if (qty <= 0) {
        return prev.filter((l) => l.productoId !== productoId);
      }
      return prev.map((l) =>
        l.productoId === productoId ? { ...l, cantidad: qty } : l,
      );
    });
  }, []);

  const quitar = useCallback((productoId: string) => {
    setLineas((prev) => prev.filter((l) => l.productoId !== productoId));
  }, []);

  const vaciar = useCallback(() => setLineas([]), []);

  const subtotal = useMemo(
    () => lineas.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0),
    [lineas],
  );

  const totalArticulos = useMemo(
    () => lineas.reduce((s, l) => s + l.cantidad, 0),
    [lineas],
  );

  const value = useMemo(
    () => ({
      lineas,
      agregar,
      actualizarCantidad,
      quitar,
      vaciar,
      subtotal,
      totalArticulos,
    }),
    [
      lineas,
      agregar,
      actualizarCantidad,
      quitar,
      vaciar,
      subtotal,
      totalArticulos,
    ],
  );

  return (
    <CarritoMostradorContext.Provider value={value}>
      {children}
    </CarritoMostradorContext.Provider>
  );
}

export function useCarritoMostrador(): CarritoMostradorContextValue {
  const ctx = useContext(CarritoMostradorContext);
  if (!ctx) {
    throw new Error("useCarritoMostrador debe usarse dentro de CarritoMostradorProvider");
  }
  return ctx;
}