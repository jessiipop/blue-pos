import { maxCombosPorExistencias } from "@/lib/ventas/combosEnVenta";

export type DisponibilidadCombo = {
  tono: "ok" | "agotado";
  texto: string;
};

export function disponibilidadCombo(
  componentes: { producto_id: string; cantidad: number; nombre: string }[],
  existencias: Map<string, number>,
): DisponibilidadCombo {
  if (componentes.length === 0) {
    return { tono: "agotado", texto: "Sin componentes" };
  }

  const max = maxCombosPorExistencias(
    componentes.map((c) => ({ producto_id: c.producto_id, cantidad: c.cantidad })),
    existencias,
  );

  if (max <= 0) {
    let peor: { nombre: string; deficit: number } | null = null;
    for (const c of componentes) {
      const stock = existencias.get(c.producto_id) ?? 0;
      if (stock < c.cantidad) {
        const deficit = c.cantidad - stock;
        if (!peor || deficit > peor.deficit) {
          peor = { nombre: c.nombre, deficit };
        }
      }
    }
    const falta = peor?.nombre ?? componentes[0]!.nombre;
    const primeraPalabra = falta.trim().split(/\s+/)[0] ?? falta;
    return { tono: "agotado", texto: `Agotado · falta ${primeraPalabra}` };
  }

  return { tono: "ok", texto: `Alcanza para ${max}` };
}