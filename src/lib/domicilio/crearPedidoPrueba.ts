import type { ConfigDomicilio } from "@/lib/domicilio/tipos";
import type { SupabaseClient } from "@supabase/supabase-js";

function cpValido(config: ConfigDomicilio | null): string {
  const lista = config?.codigos_postales ?? [];
  if (lista.length === 0) {
    return "06600";
  }
  return lista[Math.floor(Math.random() * lista.length)] ?? lista[0];
}

function elegirCantidadProductos(): number {
  return Math.random() < 0.5 ? 1 : 2;
}

function mezclar<T>(arr: T[]): T[] {
  const copia = [...arr];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Solo desarrollo: inserta un pedido vía RPC con catálogo y config actuales. */
export async function crearPedidoPruebaDomicilio(
  supabase: SupabaseClient,
  config: ConfigDomicilio | null,
  usarEfectivo: boolean,
): Promise<string> {
  if (!config?.recibiendo_pedidos) {
    throw new Error(
      "Activa «Recibiendo pedidos» para crear un pedido de prueba.",
    );
  }

  const { data: productos, error: prodError } = await supabase
    .from("productos")
    .select("id")
    .eq("activo", true)
    .in("tipo", ["directo", "preparado", "combo"]);

  if (prodError) {
    throw new Error(prodError.message);
  }
  if (!productos?.length) {
    throw new Error("No hay productos vendibles en el catálogo.");
  }

  const ids = mezclar(productos.map((p) => p.id));
  const cantidad = Math.min(elegirCantidadProductos(), ids.length);
  const items = ids.slice(0, cantidad).map((producto_id) => ({
    producto_id,
    cantidad: 1,
  }));

  const cp = cpValido(config);
  const sufijo = Date.now().toString(36).slice(-4);

  const contacto = {
    nombre_contacto: `Prueba ${sufijo}`,
    telefono: "5559876543",
    calle: "Av. Insurgentes Sur",
    numero: "1234",
    colonia: "Del Valle",
    cp,
    referencias: "Pedido generado en desarrollo",
    notas: "Prueba automática del tablero",
  };

  const metodo_pago = usarEfectivo ? "efectivo" : "tarjeta";
  const paga_con = usarEfectivo ? 2000 : undefined;

  const { data: pedidoId, error: rpcError } = await supabase.rpc(
    "crear_pedido_domicilio",
    {
      items,
      contacto,
      metodo_pago,
      paga_con: paga_con ?? null,
    },
  );

  if (rpcError) {
    throw new Error(rpcError.message);
  }
  if (!pedidoId) {
    throw new Error("La RPC no devolvió el id del pedido.");
  }

  return String(pedidoId);
}