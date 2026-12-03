"use client";

type Props = {
  pressed: boolean;
  onClick: () => void;
  disabled?: boolean;
  "aria-label"?: string;
};

export function SwitchHojaLenta({
  pressed,
  onClick,
  disabled = false,
  "aria-label": ariaLabel = "Activo en catálogo",
}: Props) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-[30px] w-[50px] shrink-0 rounded-full p-[3px] transition-colors disabled:opacity-60 ${
        pressed ? "bg-bosque" : "bg-borde"
      }`}
    >
      <span
        className={`block h-6 w-6 rounded-full bg-white transition-transform ${
          pressed ? "translate-x-5" : "translate-x-0"
        }`}
        aria-hidden
      />
    </button>
  );
}