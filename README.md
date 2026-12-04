# Blue POS 2.0

Cascarón de un punto de venta híbrido: se vende producto de mostrador y también comida con receta. Varias computadoras usan la misma base en Supabase.

Este repo trae la pantalla de inicio y las tablas. El equipo de la capacitación construye las pantallas. La primera tarea es el login.

## Login

Supabase Auth guarda la cuenta. La tabla `perfiles` se llena sola cuando alguien se registra. La pantalla se pide así:

> Agrega el login con supabase.auth.signInWithPassword.

Inventario, ventas, pagos y cancelaciones solo se leen y escriben con una sesión iniciada. Los catálogos siguen abiertos para que el inicio pueda comprobar la conexión antes del login.

## Inventario y ventas

- Una entrada es un movimiento `tipo = 'entrada'`, sin venta. La pantalla suma esa cantidad a `existencias`.
- Al cobrar, la venta queda en estado `cobrada` y cada línea genera un movimiento `tipo = 'salida_venta'` con `venta_id`. La pantalla resta la existencia.
- Al cancelar, se guarda una fila en `cancelaciones` y un movimiento `tipo = 'cancelacion'` con `venta_id`. La pantalla devuelve la existencia. El estado de la venta pasa a `cancelada`.

La base rechaza un movimiento con el tipo mal escrito, una cantidad que no sea mayor a cero, una entrada ligada a una venta, o una salida sin venta. No actualiza `existencias` por sí misma.

## Conectar otra computadora

La base vive en el proyecto Supabase `blue-pos`. Los dos valores públicos ya están en [`.env.example`](.env.example):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Copia ese archivo a `.env.local`. No commitees la service role key ni la contraseña de la base.

### Domicilio con tarjeta (Stripe)

Para cobrar pedidos a domicilio con tarjeta en desarrollo:

1. Crea claves de prueba en [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys) y pon en `.env.local`:
   - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
   - `STRIPE_SECRET_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (solo servidor; sincroniza el pago en la base)
2. En el tablero de pedidos (modo dev), crea un **pedido de prueba** con tarjeta y abre **pagar de prueba**, o ve a `/pedidos/pagar/<pedidoId>` (o la URL legada `/domicilio/pagar/<pedidoId>`) como el mismo usuario que creó el pedido.
3. Webhook local (opcional pero recomendado):

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Copia el `whsec_…` que imprime el CLI a `STRIPE_WEBHOOK_SECRET` en `.env.local`.

Tarjeta de prueba habitual: `4242 4242 4242 4242`, cualquier fecha futura y CVC.

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) (POS). Si las variables están bien, el inicio dice **Conectado**.

### Tienda del cliente (subdominio)

La misma app sirve dos hosts (ver `NEXT_PUBLIC_HOST_TIENDA` y `NEXT_PUBLIC_HOST_POS` en `.env.example`):

- **POS:** `localhost:3000` — personal (mesero / administrador).
- **Tienda:** `tienda.localhost:3000` — menú, carrito, checkout (envío o recoger), mis pedidos.
- **Delivery:** `delivery.localhost:3000` — repartidor (envíos con tarjeta ya pagados, confirmación con código del cliente).

En macOS puedes abrir la tienda con `open http://tienda.localhost:3000` después de `npm run dev`.
El módulo repartidor usa `NEXT_PUBLIC_HOST_DELIVERY` (por defecto `delivery.localhost:3000`). Crea un usuario en Supabase Auth y asigna `rol = 'repartidor'` en `perfiles`.

Aplica la migración `20261205120000_delivery_repartidor.sql` para el código de entrega y los RPC `pedidos_delivery_*` / `delivery_confirmar_entrega`.

Aplica la migración `20261204180000_tienda_cliente.sql` en Supabase para `catalogo_cliente()` y `crear_pedido_cliente()`.

## Pedirle una pantalla a Cursor

Ejemplo para una relación que el equipo todavía agrega:

> Agrega la pantalla de categorías y relaciónala con productos.

```sql
alter table public.productos
  add constraint productos_categoria_id_fkey
  foreign key (categoria_id) references public.categorias (id);
```

Ese cambio va en un archivo nuevo dentro de `supabase/migrations`. Categorías, unidades, recetas y combos no traen llave foránea.
