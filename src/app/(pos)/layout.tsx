import { GuardaPlataforma } from "@/components/GuardaPlataforma";
import { GuardaRol } from "@/components/GuardaRol";
import { Suspense, type ReactNode } from "react";

export default function PosLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <p
          role="status"
          className="mx-auto max-w-[1240px] px-6 py-12 text-[15px] text-salvia"
        >
          Revisando sesión…
        </p>
      }
    >
      <GuardaPlataforma>
        <GuardaRol>{children}</GuardaRol>
      </GuardaPlataforma>
    </Suspense>
  );
}