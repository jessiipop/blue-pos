"use client";

import { RequiereSesion } from "@/components/RequiereSesion";

export default function MenuPage() {
  return (
    <main className="app-main">
      <RequiereSesion>
        {() => (
          <div className="brand-surface mx-auto max-w-lg rounded-2xl px-8 py-12 text-center">
            <h1 className="text-2xl font-semibold">Menú</h1>
            <p className="mt-3 text-sm text-muted">Próximamente</p>
          </div>
        )}
      </RequiereSesion>
    </main>
  );
}