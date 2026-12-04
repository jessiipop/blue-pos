# hoja lenta · Guía de diseño

Esta es la **fuente única de verdad** para la UI de Blue POS (marca "hoja lenta", matcha y té bar).
Antes de tocar cualquier componente o pantalla, lee este archivo completo y síguelo **al pie de la letra**.

## 0. Reglas obligatorias

1. **No inventes.** Usa solo los colores, fuentes, radios y tamaños de este archivo. Si algo no está aquí, pregunta antes de improvisar.
2. **No uses colores sueltos** (`#hex`, `bg-green-600`, `text-gray-500`, etc.). Solo los tokens de la sección 2.
3. **Sin degradados**, salvo las rayas de la sección 4. Nada de sombras grandes, glassmorphism, blur, brillos ni emojis.
4. **Todo lo que se puede tocar es una píldora** (`rounded-full`): botones, chips, badges, inputs y switches.
5. **Las tarjetas** llevan `rounded-[28px]`; los contenedores grandes, `rounded-[32px]`.
6. **Títulos, cifras grandes y precios** van en Instrument Serif. **Todo lo demás** va en Inter.
7. **Accesibilidad:** botones y links reales, área de toque mínima de 44px y nunca texto blanco sobre lima.
8. **No cambies lógica de negocio** cuando el trabajo sea de UI.
9. Las pantallas de administración no usan carruseles, ilustraciones decorativas ni pasos tipo wizard.

## 1. Fuentes (next/font)

En `src/app/layout.tsx`:

```tsx
import { Instrument_Serif, Inter } from "next/font/google";

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument" });
const sans = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });

// <html lang="es" className={`${serif.variable} ${sans.variable}`}>
// <body className="font-sans bg-crema text-tinta cuadricula">
```

## 2. Tokens (pegar en el CSS global, Tailwind 4)

```css
@import "tailwindcss";

@theme inline {
  --font-serif: var(--font-instrument), Georgia, serif;
  --font-sans: var(--font-inter), system-ui, sans-serif;
}

@theme {
  /* Verdes */
  --color-bosque: #0E3A2A;        /* fondos oscuros, botón principal, texto de marca */
  --color-bosque-2: #12432F;      /* solo para las rayas */
  --color-bosque-3: #164A36;      /* superficies sobre fondo oscuro (notas, selects) */
  --color-lima: #CBEF5A;          /* activo, nuevo, pagado, selección */
  --color-lima-suave: #EAF5C4;    /* badge "a tiempo" */

  /* Neutros */
  --color-crema: #F4F1DE;         /* fondo de la app */
  --color-tinta: #10201A;         /* texto principal */
  --color-salvia: #4F5D55;        /* texto secundario */
  --color-salvia-oscuro: #C9D3BE; /* texto secundario sobre bosque */
  --color-borde: #D9D5BC;
  --color-borde-suave: #EEEBD8;
  --color-hover: #FBF9EE;

  /* Naranja (acción urgente) */
  --color-naranja: #C8410C;       /* botón crear, badge "tarde", borde de retraso */
  --color-naranja-texto: #A8370A; /* texto de cancelar, rechazar, agotado */
  --color-naranja-suave: #FCE3D6; /* badge "cobrar", "por vencer" */

  /* Morado (solo pill «Recoger») */
  --color-morado: #8B6BB8;
  --color-morado-suave: #EDE4F5;
  --color-morado-texto: #5C3D82;
}

/* Firmas de la marca */
.rayas { background: repeating-linear-gradient(90deg, var(--color-bosque) 0 64px, var(--color-bosque-2) 64px 128px); }
.onda { height: 22px; background: radial-gradient(circle at 22px 0, var(--color-bosque) 21px, transparent 22px) 0 0 / 44px 22px repeat-x; }
.cuadricula {
  background-color: var(--color-crema);
  background-image:
    repeating-linear-gradient(0deg, rgb(14 58 42 / .07) 0 1px, transparent 1px 56px),
    repeating-linear-gradient(90deg, rgb(14 58 42 / .07) 0 1px, transparent 1px 56px);
}
```

## 3. Escala tipográfica

| Uso | Clases |
|---|---|
| Título de página | `font-serif text-[104px] md:text-[120px] leading-[.88] tracking-[-0.03em]` con UNA palabra en `<i className="text-lima">` |
| Cifra grande (encabezado) | `font-serif text-[64px] md:text-[72px] leading-[.8]` |
| Conteo de columna | `font-serif text-[34px] leading-none` |
| Folio y precio en tarjeta | `font-serif text-[26px] leading-none` |
| Precio en lista | `font-serif text-[22px]` |
| Etiqueta / encabezado de sección | `text-[11px] md:text-[12px] font-semibold uppercase tracking-[.14em]` |
| Texto normal | `text-[15px]` (secundario: `text-[13px] text-salvia`) |
| Botón | `text-[15px] font-semibold` (lima: `font-bold`) |

En móvil, el título de página baja a `text-[64px]`.

## 4. Encabezado de página (en todas las pantallas)

Estructura fija:

```
<header className="rayas text-crema">
  <div className="mx-auto max-w-[1240px] px-6 pt-6 pb-10 flex flex-col gap-12">
    <nav> logo | links | usuario </nav>
    <div className="flex flex-wrap items-end justify-between gap-8">
      <div> etiqueta (lima, mayúsculas) + título serif con palabra itálica lima </div>
      <div> cifras grandes + acción principal </div>
    </div>
  </div>
</header>
<div className="onda" aria-hidden="true" />
<main className="mx-auto max-w-[1240px] px-6 pt-8 pb-18 flex flex-col gap-7"> … </main>
```

- **Logo:** `hoja` + `<i className="text-lima">lenta</i>`, en `font-serif text-[30px] leading-none border-l-2 border-lima pl-3`.
- **Link de navegación:** `px-4 py-3 rounded-full text-[14px] font-medium text-crema`. Activo: `bg-lima text-bosque font-semibold` con `aria-current="page"`.
- **Usuario:** píldora con borde `border border-crema/35`, más un círculo crema de 36px con la inicial en serif itálica color bosque.
- **Cifra:** número serif más una etiqueta en mayúsculas de dos líneas al lado (`text-[11px] font-semibold uppercase tracking-[.12em] leading-[1.4]`). Una cifra destacada puede ir en `text-lima`.

### Variante compacta (pantallas operativas: Domicilio y POS)

En pantallas que se usan todo el día, el espacio es para el trabajo, no para el título. **Esta variante tiene prioridad sobre las referencias HTML de docs/diseno/.**

- Misma banda `rayas` y `onda`, pero con `pt-4 pb-5` y `gap-4`.
- Fila 1: la navegación, igual que en la versión normal.
- Fila 2, en una sola línea (`flex flex-wrap items-center justify-between gap-4`):
  - A la izquierda, el título en `font-serif text-[44px] leading-none` (la palabra itálica en lima), sin etiqueta arriba.
  - A la derecha, las cifras en serif de 36px con su etiqueta de una línea al lado, el link Configuración y el switch Recibiendo pedidos.
- Altura total del encabezado compacto: **máximo 170px** en escritorio.
- El contenido usa **todo el ancho**: `<main className="w-full px-6 pt-5 pb-6">`, sin `max-w`. El contenedor del encabezado compacto también es de ancho completo (`px-6`), para que la nav y el tablero queden alineados.

Títulos por pantalla:

| Pantalla | Etiqueta | Título |
|---|---|---|
| Productos | Catálogo | Todo lo que *servimos* |
| Domicilio | Cocina y entrega | Pedidos *en vivo* |
| POS | Mostrador | Nueva *venta* |
| Combos | Catálogo | Combos *de la casa* |
| Recetas | Cocina | Nuestras *recetas* |
| Inventario | Almacén | Lo que *tenemos* |

## 5. Componentes

### Botón
| Variante | Clases | Uso |
|---|---|---|
| principal | `bg-bosque text-crema` | acción normal sobre fondo claro (Marcar listo, Enviar, Guardar) |
| lima | `bg-lima text-bosque font-bold` | acción principal sobre fondo bosque (Aceptar) |
| naranja | `bg-naranja text-white` | crear o urgente (Nuevo producto). Máximo uno por pantalla |
| contorno | `border border-borde bg-transparent text-tinta` | secundaria (Atrás) |
| peligro | `border border-borde bg-transparent text-naranja-texto` | Cancelar, Rechazar |
| contorno-oscuro | `border border-crema/40 bg-transparent text-crema` | secundaria sobre fondo bosque |

Base de todos: `inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-full text-[15px] font-semibold`.

### Badge
Base: `inline-flex px-3 py-1 rounded-full text-[12px] font-bold`.

| Estado | Clases |
|---|---|
| Pagado / Nuevo / Activo | `bg-lima text-bosque` |
| A tiempo | `bg-lima-suave text-[#2D4A12]` |
| Cobrar / Por vencer (≥ 80 % del tiempo) | `bg-naranja-suave text-naranja-texto` |
| Tipo entrega «Recoger» (pill) | `bg-morado-suave text-morado-texto ring-2 ring-inset ring-morado` |
| Tipo entrega «Envío» (pill) | `bg-naranja-suave text-naranja-texto` |
| Tarde | `bg-naranja text-white` |
| Tipo Bebida | `bg-lima text-bosque` |
| Tipo Producto | `bg-crema text-bosque ring-1 ring-inset ring-bosque` |
| Tipo Combo | `bg-bosque text-lima` |
| Tipo Insumo | `text-salvia ring-1 ring-inset ring-[#B9B59C]` |

### Chip (filtros y selectores de tiempo)
- Base: `min-h-[44px] px-4 rounded-full text-[14px] font-semibold`, con `aria-pressed`.
- Sobre bosque: sin seleccionar `border border-crema/35 text-crema`; seleccionado `bg-lima text-bosque`.
- El conteo dentro del chip va en `font-serif italic text-[18px] font-normal`.

### Switch
- Tamaño `w-[50px] h-[30px] p-[3px] rounded-full`, con una bolita de 24px.
- Encendido: `bg-bosque`, con la bolita blanca a la derecha. Apagado: `bg-borde`, con la bolita a la izquierda.
- Sobre fondo bosque: encendido `bg-lima` con la bolita `bg-bosque`.
- Es un `<button aria-pressed>`.

### Campos
- Input y select: `h-[46px] px-4 rounded-full border border-[#B9B59C] bg-crema text-[15px]`.
- Etiqueta arriba, en el estilo de etiqueta de la sección 3.

### Tarjeta
- Clara: `rounded-[28px] bg-white border border-borde p-[18px] flex flex-col gap-3`.
- Oscura (destacada): `rounded-[28px] bg-bosque text-crema p-[18px]`. Texto secundario en `text-salvia-oscuro`, notas en `bg-bosque-3 rounded-[14px] px-3 py-2 text-[13px]`.
- Contenedor de lista: `rounded-[32px] bg-white border border-borde overflow-x-auto`.

## 6. Pantallas

### Productos
- Barra de filtros: `rounded-full bg-bosque p-3.5 flex flex-wrap items-center gap-3.5`, con:
  - Buscador crema (píldora, ícono de lupa, label oculto).
  - Chips de tipo: Todos, Bebidas, Productos, Combos e Insumos, con su conteo.
  - Selector de categoría (`bg-bosque-3 text-crema border border-crema/40`).
- Lista: encabezado de columnas en estilo etiqueta (Producto, Tipo, Existencias, Precio, Activo). Filas con `px-7 py-3 border-b border-borde-suave hover:bg-hover`.
- **Miniatura:** 48×48, `rounded-2xl`, con las iniciales en minúsculas en serif itálica de 22px:
  - bebida `bg-lima text-bosque`
  - producto `bg-bosque text-crema`
  - combo `bg-naranja text-white`
  - insumo `bg-crema text-salvia ring-1 ring-borde`
- **Existencias:** un punto de 8px más el texto.
  - ok: punto `#5E8F2A`, texto tinta
  - pocas (≤ 3): punto naranja, texto `naranja-texto` semibold
  - agotado: punto `naranja-texto` con anillo `naranja-suave`, texto `naranja-texto` bold
  - insumo: punto `#B9B59C`, texto salvia
- Precio en serif de 22px y color bosque. Los insumos dicen "No se vende" en Inter de 13px, color salvia.
- Un producto inactivo se muestra con la fila al 50 % de opacidad.

### Domicilio
- Pestañas (Tablero / Terminados hoy) en una píldora bosque con padding de 6px. La activa va `bg-lima text-bosque`.
- Columnas: Nuevos, En preparación, Listos y Por entregar, en un grid `repeat(auto-fit, minmax(270px, 1fr))` con gap de 18px.
- Título de columna en estilo etiqueta, con el conteo en serif de 34px (en Nuevos, el conteo va en `text-naranja`).
- **Tarjeta de pedido compacta** (en este orden, sin repetir datos):
  1. Fila superior: folio corto en `font-serif text-[22px]` (por ejemplo `D-0042`) a la izquierda, y a la derecha **un solo** badge de tiempo (`Nuevo · 3 min`, `17 / 20 min`, `+3 min tarde`). La hora del reloj no va en la tarjeta; está en "Ver más".
  2. Colonia y nombre del cliente en una línea de 13px.
  3. Productos (`1× Nombre`), máximo 4 visibles más "+N más".
  4. Nota del cliente, solo si existe.
  5. Fila con el total en serif de 22px a la izquierda y el badge de pago a la derecha.
  6. Botones **lado a lado**: principal `flex-1` y secundario de ancho automático. Nunca apilados.
  7. "Ver más" como link pequeño de 13px, alineado a la izquierda, junto a los botones o arriba de ellos. Nunca un renglón propio centrado.
  - Padding de 16px, gap de 10px. Una tarjeta nueva sin acciones abiertas no debe pasar de **~300px de alto**.
- **Pedido nuevo:** tarjeta oscura con `ring-4 ring-lima` y badge `Nuevo · N min` en lima. Botones lima y contorno-oscuro.
- **Demás estados:** tarjeta clara con botones principal y peligro.
- Pill de tipo de entrega: «Recoger» en morado (tabla de badges), «Envío» en naranja suave.
- **Por entregar (cocina):** envíos y **recoger** en `en_camino` (visibles en la columna). Envío: reparto por delivery. Recoger: texto «Entrega en Mostrador» (sin botón Entregado aquí); la acción de entregar/cobrar es en **Mostrador** (`/mostrador`, cola Por recoger).
- **Retrasado:** tarjeta clara con `border-2 border-naranja` y badge "Tarde".
- Las acciones que piden datos (tiempo, motivo o repartidor) se abren **dentro de la tarjeta**, debajo de una línea punteada (`border-t border-dashed`). Nada de modales.
- **Encabezado:** usa la **variante compacta** de la sección 4.
- **Layout de tablero (kanban a pantalla completa):**
  - El tablero ocupa todo el ancho y el alto restante: `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4` con `lg:h-[calc(100vh-170px-22px-64px)]`.
  - Cada **columna es un carril**: `rounded-[28px] bg-white/55 border border-borde-suave p-3 flex flex-col gap-3 min-h-0`.
  - El encabezado del carril queda fijo arriba (etiqueta + conteo) y las tarjetas hacen scroll **dentro del carril** (`flex-1 overflow-y-auto`), no en la página completa.
  - En pantallas menores de 1024px, los carriles se apilan y crecen con su contenido.
- **Pestañas y "Pedido de prueba":** van en una sola barra arriba del tablero (`flex items-center justify-between`), con margen inferior de 16px.
- **Pestañas:** la píldora bosque mide lo que su contenido (`inline-flex self-start`), no el ancho completo. La pestaña inactiva va sin borde: `bg-transparent text-crema`.
- **Acciones del tablero:** el switch "Recibiendo pedidos" va **en el encabezado**, a la derecha, junto a las cifras (estilo contorno-oscuro con switch lima). "Configuración" es un link en la misma zona (solo admin). "Pedido de prueba" (solo en desarrollo) va como botón contorno pequeño a la derecha de las pestañas, nunca como acción principal.
- **Cifras del encabezado:** `Nuevos` (en lima) y `Entregados hoy`, siempre con 2 dígitos (`02`, `14`). Los conteos de columna también van con 2 dígitos.
- **Carril vacío:** el espacio vacío **llena todo el carril** (`flex-1`) con borde `border-2 border-dashed border-borde rounded-[22px]`, centrado, con un ícono de taza de línea (24px, salvia) y "Sin pedidos" en `font-serif italic text-[22px] text-salvia`. En Nuevos, si está apagado "Recibiendo pedidos", dice "Pausado" con un link para reactivarlo.
- **Tablero vacío completo:** **no** se agrega una tarjeta grande extra. Solo el carril Nuevos cambia su texto a "Todo *tranquilo*" (serif de 28px, la itálica en bosque) con una línea abajo: "Aquí aparecerán los pedidos y sonará una alerta." (13px, salvia).

### Recetas
- Encabezado **editorial** (sección 4), contenido `max-w-[1240px]`; título «Nuestras *recetas*».
- Vista en **grid** de tarjetas claras (`sm:grid-cols-2`, `lg:grid-cols-3`), una por producto tipo preparado: miniatura lima 48×48 con iniciales, nombre, precio serif, lista de insumos `Nombre · cantidad unidad`; línea de costo estimado solo si todos los insumos tienen precio.
- **Sin receta primero** en el orden de la cuadrícula; badge `bg-naranja-suave text-naranja-texto` «Sin receta» y botón principal «Crear receta» en la tarjeta.
- **Chips** de filtro con `aria-pressed` (Todas, Con receta, Sin receta); activo `bg-lima text-bosque`, inactivo borde sobre blanco.
- **Panel lateral** fijo a la derecha al editar (sin modal): overlay `bg-bosque/25`, ancho máx. ~440px; secciones «Detalles» e insumos con cantidad editable en línea; selector de insumo muestra la unidad (`Nombre · g`).

### Tienda en línea (cliente, host `t`)

- Diseño **mobile-first** (referencia **390px**); escritorio amplía tipografía y muestra de nuevo los links del encabezado.
- Encabezado con rayas: título serif **40px** en móvil → **88px** en `lg`; padding horizontal **16px** en móvil.
- Navegación principal en **barra fija inferior** (solo &lt; `md`): Menú, Carrito, Pedidos o Entrar; área táctil **48px**; `padding-bottom` con `safe-area-inset-bottom`.
- En el encabezado, los links duplicados (Menú / carrito / pedidos) se ocultan en móvil; quedan logo + sesión.
- Menú: grilla **1 columna** en móvil; barra de búsqueda y chips apilados o con scroll horizontal en chips; tarjetas con CTA ancho completo.
- Con artículos en carrito: **resumen fijo** sobre la barra inferior (total + «Ver carrito»).
- Carrito / checkout: acción principal **fija** sobre la barra inferior en móvil (total + pagar / confirmar); resumen del checkout **arriba** del formulario en pantallas pequeñas.
- Mis pedidos: código de entrega en serif **32px**; tarjetas apiladas a ancho completo.

### App repartidor (host `d`)

- Igual **mobile-first** (390px): título operativo **32px** → **56px** en `md`.
- Barra inferior fija (&lt; `sm`): «Mis entregas»; en detalle, píldora «En ruta».
- Lista: CTAs **columna** a ancho completo (**48px** alto); primario bosque.
- Detalle: contacto (llamar, WhatsApp, mapa) en columna en móvil; **Confirmar entregado** fijo sobre la barra inferior con `form` asociado al input de código.

### Mostrador (`/mostrador`)

- Pantalla operativa a **todo el ancho**; encabezado **compacto** (§4).
- Layout en desktop: **carrito fijo a la izquierda** (`minmax(300px, 360px)`), menú a la derecha; en móvil el carrito arriba del menú.
- Columna izquierda: **carrito** arriba y **cola Por recoger** abajo (`max-h` con scroll): pedidos `recoger` en `en_camino` (tienda o venta mostrador tras «Listo en barra» en cocina). Vacío: caja punteada «Nadie en barra». Tarjetas mismas reglas que domicilio §Pedidos; acción principal **Entregado** (+ cobro `en_tienda` inline).
- Carrito: tarjeta `rounded-[28px]`, líneas con botones ± de **44px**, total en serif, cobro **efectivo** (monto y cambio) o **tarjeta terminal** (confirmación sin Stripe en pantalla).
- Menú touch: chips de **categoría** (scroll horizontal) y chips de **tipo** (Todos, Bebidas, Productos, Combos); grilla de tiles con imagen `aspect-[5/3]`, toque agrega al carrito.
- Agotado: tile al 50 % opacidad, badge naranja suave «Agotado», deshabilitado.
- Éxito venta nueva: banner lima efímero (~3 s) con folio `D-…`; el carrito queda vacío listo para el siguiente pedido (sin link al tablero).

## 7. Checklist antes de terminar

- [ ] No hay colores fuera de los tokens (busca `#` y clases como `green-`, `gray-` o `blue-`).
- [ ] Todas las pantallas usan el mismo encabezado con rayas y onda, **con la navegación incluida** (logo, links y usuario).
- [ ] Pantallas editoriales (Productos, Combos, Recetas, Inventario): contenido y encabezado con el mismo `max-w-[1240px]`. Pantallas operativas (`/pedidos` tablero, `/mostrador`): encabezado compacto y contenido a todo el ancho.
- [ ] En `/pedidos` (tablero en vivo), a 1440×900 se ven los 4 carriles completos sin hacer scroll en la página.
- [ ] Los estados vacíos usan la caja punteada; no hay espacios grandes en blanco.
- [ ] Los títulos y precios están en serif, y el resto en Inter.
- [ ] Botones, chips, badges e inputs son píldoras.
- [ ] No hay modales para acciones de tarjeta.
- [ ] Contraste correcto: nunca texto blanco sobre lima, y el naranja solo lleva texto blanco en botones y badges en negritas.
- [ ] Se ve bien a 390px de ancho (el encabezado se apila y las tablas hacen scroll horizontal).
- [ ] `npm run typecheck` y `npm run lint` pasan.
