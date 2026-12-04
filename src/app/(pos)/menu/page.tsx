import { redirect } from "next/navigation";
import { urlBaseTienda } from "@/lib/plataforma";

export default function MenuRedirectPage() {
  redirect(urlBaseTienda());
}