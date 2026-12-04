"use client";

import { useCarritoTienda } from "@/context/CarritoTiendaContext";
import Link from "next/link";

function IconoCarrito({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 6h15l-1.5 9h-12L6 6z" />
      <path d="M6 6 5 3H2" />
      <circle cx="9" cy="20" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18" cy="20" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

type Props = {
  className?: string;
  variant?: "nav" | "header";
};

export function EnlaceCarritoTienda({
  className = "",
  variant = "nav",
}: Props) {
  const { totalArticulos } = useCarritoTienda();
  const conteo = totalArticulos > 99 ? "99+" : String(totalArticulos);

  const base =
    variant === "nav"
      ? "relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-3"
      : "relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-crema/40 px-4";

  const aria =
    totalArticulos > 0
      ? `Carrito, ${totalArticulos} artículos`
      : "Carrito";

  return (
    <Link href="/carrito" className={`${base} ${className}`} aria-label={aria}>
      <IconoCarrito />
      {totalArticulos > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-lima px-1 text-[11px] font-bold leading-none text-bosque">
          {conteo}
        </span>
      ) : null}
    </Link>
  );
}