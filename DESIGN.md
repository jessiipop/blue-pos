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
- Columnas: Nuevos, En preparación, Listos y En camino, en un grid `repeat(auto-fit, minmax(270px, 1fr))` con gap de 18px.
- Título de columna en estilo etiqueta, con el conteo en serif de 34px (en Nuevos, el conteo va en `text-naranja`).
- **Pedido nuevo:** tarjeta oscura con `ring-4 ring-lima` y badge `Nuevo · N min` en lima. Botones lima y contorno-oscuro.
- **Demás estados:** tarjeta clara con botones principal y peligro.
- **Retrasado:** tarjeta clara con `border-2 border-naranja` y badge "Tarde".
- Las acciones que piden datos (tiempo, motivo o repartidor) se abren **dentro de la tarjeta**, debajo de una línea punteada (`border-t border-dashed`). Nada de modales.
- **Layout:** `<main>` usa `max-w-[1240px] mx-auto px-6` (el mismo ancho que el encabezado). Las 4 columnas van **lado a lado** en escritorio (`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[18px] items-start`). Nunca van apiladas en pantallas de 1024px o más.
- **Pestañas:** la píldora bosque mide lo que su contenido (`inline-flex self-start`), no el ancho completo. La pestaña inactiva va sin borde: `bg-transparent text-crema`.
- **Acciones del tablero:** el switch "Recibiendo pedidos" va **en el encabezado**, a la derecha, junto a las cifras (estilo contorno-oscuro con switch lima). "Configuración" es un link en la misma zona (solo admin). "Pedido de prueba" (solo en desarrollo) va como botón contorno pequeño a la derecha de las pestañas, nunca como acción principal.
- **Cifras del encabezado:** `Nuevos` (en lima) y `Entregados hoy`, siempre con 2 dígitos (`02`, `14`). Los conteos de columna también van con 2 dígitos.
- **Columna vacía:** en lugar de texto suelto, una caja de `min-h-[160px] rounded-[28px] border-2 border-dashed border-borde` centrada, con un ícono de taza de línea (24px, color salvia) y el texto "Sin pedidos" en `font-serif italic text-[22px] text-salvia`. En Nuevos, si está apagado "Recibiendo pedidos", el texto dice "Pausado" y hay un link para reactivarlo.
- **Tablero vacío completo:** si las 4 columnas están vacías, arriba del grid va una tarjeta bosque de ancho completo con "Todo *tranquilo*" en serif de 40px (la itálica en lima) y debajo, en crema, el texto "Los pedidos nuevos aparecerán aquí y sonará una alerta."

## 7. Checklist antes de terminar

- [ ] No hay colores fuera de los tokens (busca `#` y clases como `green-`, `gray-` o `blue-`).
- [ ] Todas las pantallas usan el mismo encabezado con rayas y onda, **con la navegación incluida** (logo, links y usuario).
- [ ] El contenido usa el mismo ancho máximo que el encabezado (1240px) y no queda angosto al centro.
- [ ] Los estados vacíos usan la caja punteada; no hay espacios grandes en blanco.
- [ ] Los títulos y precios están en serif, y el resto en Inter.
- [ ] Botones, chips, badges e inputs son píldoras.
- [ ] No hay modales para acciones de tarjeta.
- [ ] Contraste correcto: nunca texto blanco sobre lima, y el naranja solo lleva texto blanco en botones y badges en negritas.
- [ ] Se ve bien a 390px de ancho (el encabezado se apila y las tablas hacen scroll horizontal).
- [ ] `npm run typecheck` y `npm run lint` pasan.