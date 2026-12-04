import type { SupabaseClient } from "@supabase/supabase-js";

function faltaRpc(message: string | undefined): boolean {
  return (
    Boolean(message?.includes("config_domicilio_set_recibiendo")) ||
    Boolean(message?.includes("PGRST202"))
  );
}

/** Personal (mesero/admin) vía RPC; respaldo directo si la migración aún no está aplicada. */
export async function actualizarRecibiendoPedidos(
  supabase: SupabaseClient,
  activo: boolean,
): Promise<{ error: Error | null }> {
  const { error: rpcError } = await supabase.rpc("config_domicilio_set_recibiendo", {
    p_activo: activo,
  });

  if (!rpcError) {
    return { error: null };
  }

  if (!faltaRpc(rpcError.message)) {
    return { error: new Error(rpcError.message) };
  }

  const { error: upError } = await supabase
    .from("config_domicilio")
    .update({ recibiendo_pedidos: activo })
    .eq("id", 1);

  if (upError) {
    return { error: new Error(upError.message) };
  }
  return { error: null };
}