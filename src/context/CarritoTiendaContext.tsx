"use client";

import type { LineaCarritoTienda } from "@/lib/tienda/tipos";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "hl-carrito-tienda";

type CarritoTiendaContextValue = {
  lineas: LineaCarritoTienda[];
  agregar: (linea: Omit<LineaCarritoTienda, "cantidad">, cantidad?: number) => void;
  actualizarCantidad: (productoId: string, cantidad: number) => void;
  quitar: (productoId: string) => void;
  vaciar: () => void;
  subtotal: number;
  totalArticulos: number;
};

const CarritoTiendaContext = createContext<CarritoTiendaContextValue | null>(
  null,
);

function leerStorage(): LineaCarritoTienda[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LineaCarritoTienda[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CarritoTiendaProvider({ children }: { children: ReactNode }) {
  const [lineas, setLineas] = useState<LineaCarritoTienda[]>(() =>
    typeof window !== "undefined" ? leerStorage() : [],
  );
  const [persistenciaLista, setPersistenciaLista] = useState(
    () => typeof window === "undefined",
  );

  useEffect(() => {
    setLineas(leerStorage());
    setPersistenciaLista(true);
  }, []);

  useEffect(() => {
    if (!persistenciaLista) {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lineas));
  }, [lineas, persistenciaLista]);

  const agregar = useCallback(
    (linea: Omit<LineaCarritoTienda, "cantidad">, cantidad = 1) => {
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
    () =>
      lineas.reduce((acc, l) => acc + l.precioUnitario * l.cantidad, 0),
    [lineas],
  );

  const totalArticulos = useMemo(
    () => lineas.reduce((acc, l) => acc + l.cantidad, 0),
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
    <CarritoTiendaContext.Provider value={value}>
      {children}
    </CarritoTiendaContext.Provider>
  );
}

export function useCarritoTienda(): CarritoTiendaContextValue {
  const ctx = useContext(CarritoTiendaContext);
  if (!ctx) {
    throw new Error("useCarritoTienda debe usarse dentro de CarritoTiendaProvider");
  }
  return ctx;
}