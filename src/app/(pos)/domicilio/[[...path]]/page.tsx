import { redirect } from "next/navigation";

type Props = {
  params: Promise<{ path?: string[] }>;
};

/** Legado: /domicilio y subrutas → /pedidos (complementa next.config redirects). */
export default async function DomicilioLegacyRedirectPage({ params }: Props) {
  const { path } = await params;
  const suffix = path?.length ? `/${path.join("/")}` : "";
  redirect(`/pedidos${suffix}`);
}