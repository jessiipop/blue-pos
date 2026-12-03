"use client";

import { badgeBase } from "@/components/hoja-lenta/classes";
import {
  rutaFotoArticulo,
  rutaPortadaCombo,
} from "@/lib/ventas/comboPresentacion";
import Image from "next/image";
import { useState } from "react";

type Props = {
  nombre: string;
  descuentoPct: number;
  className?: string;
};

export function ComboFotoAdmin({ nombre, descuentoPct, className = "" }: Props) {
  const [usaPortada, setUsaPortada] = useState(false);
  const rutaFoto = nombre.trim() ? rutaFotoArticulo(nombre, true) : "";
  const ruta = usaPortada ? rutaPortadaCombo(nombre) : rutaFoto;

  function onError() {
    if (!usaPortada && nombre.trim()) {
      setUsaPortada(true);
    }
  }

  if (!nombre.trim()) {
    return (
      <div
        className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[22px] border border-dashed border-borde bg-hover ${className}`}
      >
        <p className="px-4 text-center font-serif text-[22px] italic text-salvia">
          Vista previa
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-bosque-3 ${className}`}
    >
      {ruta ? (
        <Image
          src={ruta}
          alt=""
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 33vw"
          onError={onError}
        />
      ) : null}
      {descuentoPct > 0 ? (
        <span
          className={`absolute right-3 top-3 ${badgeBase} bg-lima text-bosque`}
        >
          −{descuentoPct} %
        </span>
      ) : null}
    </div>
  );
}