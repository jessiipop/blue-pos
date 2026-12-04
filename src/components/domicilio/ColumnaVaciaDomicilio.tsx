import { btnContorno } from "@/components/hoja-lenta/classes";

import type { EstadoPedidoDomicilio } from "@/lib/domicilio/tipos";

type Props = {
  columna: EstadoPedidoDomicilio;
  pausado?: boolean;
  tableroVacio?: boolean;
  onReactivar?: () => void;
  reactivando?: boolean;
  className?: string;
};

function IconoTaza() {
  return (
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
  );
}

export function ColumnaVaciaDomicilio({
  columna,
  pausado = false,
  tableroVacio = false,
  onReactivar,
  reactivando = false,
  className = "",
}: Props) {
  const base = `flex flex-1 flex-col items-center justify-center gap-3 rounded-[22px] border-2 border-dashed border-borde px-4 py-6 text-center ${className}`;

  if (columna === "pendiente" && tableroVacio && !pausado) {
    return (
      <div className={base}>
        <p className="font-serif text-[28px] leading-tight text-tinta">
          Todo <i className="text-bosque not-italic">tranquilo</i>
        </p>
        <p className="text-[13px] text-salvia">
          Aquí aparecerán los pedidos y sonará una alerta.
        </p>
      </div>
    );
  }

  const mensaje =
    columna === "pendiente" && pausado
      ? "Pausado"
      : columna === "en_camino"
        ? "Sin pedidos por entregar"
        : "Sin pedidos";

  const secundarioPorEntregar =
    columna === "en_camino" ? (
      <p className="max-w-[240px] text-[12px] leading-snug text-salvia">
        Envío: reparto por delivery. Recoger: también en Mostrador para entregar y
        cobrar.
      </p>
    ) : null;

  return (
    <div className={base}>
      <IconoTaza />
      <p className="font-serif text-[22px] italic text-salvia">{mensaje}</p>
      {secundarioPorEntregar}
      {columna === "pendiente" && pausado && onReactivar ? (
        <button
          type="button"
          disabled={reactivando}
          onClick={onReactivar}
          className={`${btnContorno} min-h-[44px] px-4 text-[14px]`}
        >
          {reactivando ? "Activando…" : "Reactivar pedidos"}
        </button>
      ) : null}
    </div>
  );
}