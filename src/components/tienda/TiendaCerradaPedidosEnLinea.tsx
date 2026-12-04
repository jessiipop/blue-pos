"use client";

import { tarjetaClara } from "@/components/hoja-lenta/classes";

type Props = {
  horarioTienda: string;
  className?: string;
};

export function TiendaCerradaPedidosEnLinea({
  horarioTienda,
  className = "",
}: Props) {
  return (
    <div
      role="status"
      className={`${tarjetaClara} border-2 border-lima-oscuro bg-lima-suave text-tinta ${className}`}
    >
      <p className="font-serif text-[26px] leading-tight text-bosque">
        Cerramos pedidos en línea por hoy
      </p>
      <p className="mt-2 text-[15px] leading-snug text-tinta">
        Puedes seguir viendo el menú, pero no tomamos pedidos a domicilio ni
        recoger en tienda por ahora.
      </p>
      <p className="mt-3 text-[14px] text-salvia">
        Vuelve en el horario de la tienda:{" "}
        <span className="font-semibold text-bosque">{horarioTienda}</span>.
      </p>
    </div>
  );
}