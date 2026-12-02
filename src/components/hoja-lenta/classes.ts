/** Clases reutilizables — ver DESIGN.md */

export const btnBase =
  "inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-full text-[15px] font-semibold disabled:opacity-60 transition-opacity";

export const btnPrincipal = `${btnBase} bg-bosque text-crema`;
export const btnLima = `${btnBase} bg-lima text-bosque font-bold`;
export const btnNaranja = `${btnBase} bg-naranja text-white`;
export const btnContorno = `${btnBase} border border-borde bg-transparent text-tinta`;
export const btnPeligro = `${btnBase} border border-borde bg-transparent text-naranja-texto`;
export const btnContornoOscuro = `${btnBase} border border-crema/40 bg-transparent text-crema`;

export const badgeBase = "inline-flex px-3 py-1 rounded-full text-[12px] font-bold";
export const etiqueta =
  "text-[11px] md:text-[12px] font-semibold uppercase tracking-[.14em]";
export const inputHoja =
  "h-[46px] w-full min-w-0 px-4 rounded-full border border-borde bg-crema text-[15px] text-tinta outline-none focus:border-bosque";
export const tarjetaClara =
  "rounded-[28px] bg-white border border-borde p-[18px] flex flex-col gap-3";
export const tarjetaOscura =
  "rounded-[28px] bg-bosque text-crema p-[18px] flex flex-col gap-3";
export const contenedorLista =
  "rounded-[32px] bg-white border border-borde overflow-x-auto";
export const chipBase =
  "min-h-[44px] px-4 rounded-full text-[14px] font-semibold";
export const chipBosqueOff = `${chipBase} border border-crema/35 text-crema`;
export const chipBosqueOn = `${chipBase} bg-lima text-bosque`;
export const bannerError =
  "rounded-full border border-naranja-suave bg-naranja-suave px-5 py-3 text-[13px] text-naranja-texto";
export const bannerOk =
  "rounded-full border border-lima-suave bg-lima-suave px-5 py-3 text-[13px] text-bosque";