import { DetalleEntregaDelivery } from "@/components/delivery/DetalleEntregaDelivery";

type Props = {
  params: Promise<{ pedidoId: string }>;
};

export default async function EntregaDeliveryPage({ params }: Props) {
  const { pedidoId } = await params;
  return <DetalleEntregaDelivery pedidoId={pedidoId} />;
}