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

export type ResultadoPedidoPrueba = {
  id: string;
  ventaId: string;
  folio: string | null;
  tipoEntrega: "envio" | "recoger";
  metodoPago: "tarjeta" | "en_tienda";
};

/** Solo desarrollo: inserta un pedido vía RPC con catálogo y config actuales. */
export async function crearPedidoPruebaDomicilio(
  supabase: SupabaseClient,
  config: ConfigDomicilio | null,
  usarRecogerEnTienda: boolean,
): Promise<ResultadoPedidoPrueba> {
  if (!config?.recibiendo_pedidos) {
    throw new Error(
      "Activa «Recibiendo pedidos» para crear un pedido de prueba.",
    );
  }

  const { data: catalogo, error: catError } = await supabase.rpc("catalogo_cliente");
  if (catError) {
    throw new Error(catError.message);
  }
  const disponibles = (catalogo ?? []).filter(
    (p: { disponible?: boolean }) => p.disponible === true,
  ) as { id: string }[];

  if (!disponibles.length) {
    throw new Error(
      "No hay productos con stock suficiente. Revisa inventario o sembrado en Supabase.",
    );
  }

  const ids = mezclar(disponibles.map((p) => p.id));
  const cantidad = Math.min(elegirCantidadProductos(), ids.length);
  const items = ids.slice(0, cantidad).map((producto_id) => ({
    producto_id,
    cantidad: 1,
  }));

  const cp = cpValido(config);
  const sufijo = Date.now().toString(36).slice(-4);
  const tipo_entrega = usarRecogerEnTienda ? "recoger" : "envio";
  const metodo_pago = usarRecogerEnTienda ? "en_tienda" : "tarjeta";

  const contacto = {
    nombre_contacto: `Prueba ${sufijo}`,
    telefono: "5559876543",
    calle: tipo_entrega === "envio" ? "Av. Insurgentes Sur" : null,
    numero: tipo_entrega === "envio" ? "1234" : null,
    colonia: tipo_entrega === "envio" ? "Del Valle" : null,
    cp: tipo_entrega === "envio" ? cp : null,
    referencias: "Pedido generado en desarrollo",
    notas: "Prueba automática del tablero",
  };

  const { data: pedidoId, error: rpcError } = await supabase.rpc(
    "crear_pedido_cliente",
    {
      items,
      contacto,
      metodo_pago,
      tipo_entrega,
      paga_con: null,
    },
  );

  if (rpcError) {
    throw new Error(rpcError.message);
  }
  if (!pedidoId) {
    throw new Error("La RPC no devolvió el id del pedido.");
  }

  if (metodo_pago === "tarjeta") {
    const { error: pagoError } = await supabase.rpc("domicilio_simular_pago_prueba", {
      p_pedido_id: pedidoId,
    });
    if (pagoError) {
      throw new Error(
        `Pedido creado pero sin pago de prueba: ${pagoError.message}. Aplica la migración domicilio_pago_prueba en Supabase.`,
      );
    }
  }

  const { data: fila, error: folioError } = await supabase
    .from("pedidos_domicilio")
    .select("venta_id, ventas ( folio )")
    .eq("id", pedidoId)
    .maybeSingle();

  if (folioError) {
    throw new Error(folioError.message);
  }

  const ventasRaw = fila?.ventas as
    | { folio: string | null }
    | { folio: string | null }[]
    | null
    | undefined;
  const ventas = Array.isArray(ventasRaw) ? (ventasRaw[0] ?? null) : (ventasRaw ?? null);

  return {
    id: String(pedidoId),
    ventaId: String(fila?.venta_id ?? ""),
    folio: ventas?.folio ?? null,
    tipoEntrega: tipo_entrega,
    metodoPago: metodo_pago,
  };
}