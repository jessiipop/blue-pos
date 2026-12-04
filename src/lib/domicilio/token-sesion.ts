import { getSupabaseBrowser } from "@/lib/supabase";

export async function tokenDeSesion(): Promise<string> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}