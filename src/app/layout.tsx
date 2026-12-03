import type { Metadata } from "next";
import { Instrument_Serif, Inter } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { GuardaPlataforma } from "@/components/GuardaPlataforma";
import { GuardaRol } from "@/components/GuardaRol";
import "./globals.css";

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
});

const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "hoja lenta · POS",
  description:
    "Punto de venta hoja lenta — matcha y té en la Condesa. Varios puntos comparten Supabase.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${serif.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full font-sans cuadricula text-tinta">
        <div className="brand-app flex min-h-full flex-col">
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
        </div>
      </body>
    </html>
  );
}