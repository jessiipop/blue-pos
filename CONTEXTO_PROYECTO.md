# Contexto del proyecto Blue POS 2.0

Documento de referencia para onboarding, capacitación y trabajo con agentes de IA. Generado a partir del código y migraciones del repositorio.

---

## Stack y dependencias principales

| Capa | Tecnología |
|------|------------|
| Framework | **Next.js** 16.4.3 (App Router, `src/app`) |
| UI | **React** 19.3.0, **Tailwind CSS** 4 (`@tailwindcss/turbopack`) |
| Backend / datos | **Supabase** (`@supabase/supabase-js` ^2.119.1): Auth + Postgres + RLS parcial |
| Lenguaje | **TypeScript** 5 |
| Calidad | ESLint 9 (`eslint-config-next`), `tsc --noEmit` |

### Scripts npm

| Script | Uso |
|--------|-----|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `start` | Producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificación de tipos |
| `npm run verify:recetas-schema` | Valida esquema de recetas contra la base |
| `npm run generate:portadas-venta` | Genera ilustraciones de productos para venta |
| `npm run generate:combo-portadas` | Portadas de combos desde Supabase |

### Variables de entorno (cliente)

Solo se usan en el navegador (ver `.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

No se commitea ni se usa en cliente la **service role key**.

### Arquitectura de la app

- Cliente Supabase singleton: `src/lib/supabase.ts` (`getSupabaseBrowser()`).
- Layout raíz: `GuardaPlataforma` (sesión) → `GuardaRol` (rol + redirección) → `BarraSesion` + páginas.
- Autenticación: `supabase.auth.signInWithPassword` y registro en `LoginForm`; perfil en tabla `perfiles` vía trigger `handle_new_user`.

---

## Árbol de carpetas (sin `node_modules`, `.git`, `.next`)

```
blue-pos/
├── AGENTS.md
├── CONTEXTO_PROYECTO.md
├── README.md
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── tsconfig.json
├── .env.example
├── public/
│   ├── combos/              # assets UI combos (descuentos, carrusel, portadas SVG)
│   ├── productos/portadas/  # ilustraciones SVG por producto (muchas entradas)
│   └── …                    # login-fondo.jpg, iconos Next, etc.
├── scripts/
│   ├── generate-portadas-venta.ts
│   ├── generate-combo-portadas.mjs
│   ├── verify-recetas-schema.sh
│   └── apply-recetas-fkeys.sql
├── supabase/
│   ├── config.toml
│   └── migrations/          # esquema Postgres ordenado por timestamp
└── src/
    ├── app/                   # rutas Next.js
    │   ├── layout.tsx
    │   ├── page.tsx           # inicio (admin)
    │   ├── login/
    │   ├── pedidos/           # POS mesero
    │   ├── ventas/            # redirección legada
    │   ├── catalogos/         # hub + subrutas
    │   ├── inventario/
    │   ├── combos/
    │   ├── recetas/
    │   └── api/venta-portada/ # API ilustraciones
    ├── components/            # UI por módulo (catalogos, ventas, pos, inventario, …)
    ├── context/
    │   └── PerfilRolContext.tsx
    └── lib/                   # roles, rutas, catálogos, ventas, recetas, combos
```

---

## Esquema de base de datos (Supabase / Postgres)

Estado efectivo al aplicar todas las migraciones en `supabase/migrations/` en orden cronológico.

### Diagrama de relaciones (resumen)

```
auth.users ──1:1──► perfiles

categorias ◄── productos.categoria_id
unidades   ◄── productos.unidad_id

productos ◄── existencias (1:1 por producto_id unique)
productos ◄── recetas.producto_id (unique por producto)
productos ◄── receta_insumos.insumo_id
productos ◄── combo_componentes.combo_id | producto_id

ventas ──► venta_lineas
ventas ──► pagos
ventas ──► cancelaciones
ventas ◄── movimientos_inventario.venta_id (salida_venta | cancelacion)
```

**Sin FK en migraciones (solo referencia lógica):** `ventas.caja_id` → `cajas`, `venta_lineas.producto_id` → `productos`, `pagos.venta_id` → `ventas`, `movimientos_inventario.caja_id` → `cajas`.

---

### Tablas y columnas

#### `categorias`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | `gen_random_uuid()` |
| nombre | text NOT NULL | |
| orden | integer NOT NULL | default 0 |
| created_at | timestamptz NOT NULL | default now() |

#### `unidades`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| nombre | text NOT NULL | |
| abreviatura | text NOT NULL | |

#### `productos`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| nombre | text NOT NULL | |
| tipo | text NOT NULL | Valores previstos: `directo`, `preparado`, `insumo`, `combo` (sin CHECK en BD) |
| categoria_id | uuid | FK → `categorias(id)` |
| unidad_id | uuid | FK → `unidades(id)` |
| precio | numeric(12,2) | |
| codigo | text | |
| activo | boolean NOT NULL | default true |
| created_at | timestamptz NOT NULL | |

#### `cajas`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| nombre | text NOT NULL | |
| activa | boolean NOT NULL | default true |

#### `recetas`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| producto_id | uuid NOT NULL | FK → `productos(id)` ON DELETE CASCADE, unique |
| nombre | text NOT NULL | |
| rendimiento | numeric(12,3) NOT NULL | default 1, CHECK > 0 |

#### `receta_insumos`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| receta_id | uuid NOT NULL | FK → `recetas(id)` ON DELETE CASCADE |
| insumo_id | uuid NOT NULL | FK → `productos(id)` ON DELETE CASCADE |
| cantidad | numeric(12,3) NOT NULL | CHECK > 0 |

Índice único: `(receta_id, insumo_id)`.

#### `combo_componentes`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| combo_id | uuid NOT NULL | FK → `productos(id)` (combo) ON DELETE CASCADE |
| producto_id | uuid NOT NULL | FK → `productos(id)` (componente) ON DELETE CASCADE |
| cantidad | numeric(12,3) NOT NULL | default 1, CHECK > 0 |

Índice único: `(combo_id, producto_id)`.

#### `perfiles`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | FK → `auth.users(id)` ON DELETE CASCADE |
| nombre | text | |
| rol | text NOT NULL | default `mesero`, CHECK `mesero` \| `administrador` |
| created_at | timestamptz NOT NULL | |

#### `ventas`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| caja_id | uuid | sin FK |
| folio | text | |
| estado | text NOT NULL | default `abierta`, CHECK ver enums |
| total | numeric(12,2) NOT NULL | default 0 |
| created_at | timestamptz NOT NULL | |

#### `venta_lineas`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| venta_id | uuid NOT NULL | FK → `ventas(id)` |
| producto_id | uuid | sin FK |
| cantidad | numeric(12,3) NOT NULL | |
| precio_unitario | numeric(12,2) NOT NULL | |
| notas | text | p. ej. descuento de combo |

#### `pagos`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| venta_id | uuid | sin FK |
| metodo | text NOT NULL | p. ej. `efectivo` en el POS |
| monto | numeric(12,2) NOT NULL | |
| created_at | timestamptz NOT NULL | |

#### `cancelaciones`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| venta_id | uuid NOT NULL | FK → `ventas(id)` |
| motivo | text | |
| created_at | timestamptz NOT NULL | |

#### `existencias`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| producto_id | uuid NOT NULL UNIQUE | FK → `productos(id)` |
| cantidad | numeric(12,3) NOT NULL | default 0 |

#### `movimientos_inventario`

| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| producto_id | uuid NOT NULL | FK → `productos(id)` |
| caja_id | uuid | sin FK |
| venta_id | uuid | FK → `ventas(id)`, nullable según tipo |
| tipo | text NOT NULL | CHECK ver enums |
| cantidad | numeric(12,3) NOT NULL | CHECK > 0 |
| nota | text | |
| created_at | timestamptz NOT NULL | |

**CHECK `movimientos_origen`:**

- `entrada` → `venta_id` debe ser NULL
- `salida_venta` o `cancelacion` → `venta_id` debe ser NOT NULL

---

### Enums y valores restringidos (CHECK o convención)

| Ámbito | Valores |
|--------|---------|
| `ventas.estado` | `abierta`, `cobrada`, `cancelada` |
| `movimientos_inventario.tipo` | `entrada`, `salida_venta`, `cancelacion` |
| `perfiles.rol` | `mesero`, `administrador` |
| `productos.tipo` (convención app) | `directo`, `preparado`, `insumo`, `combo` |

---

### Triggers y funciones

**`handle_new_user()`** (versión final en `20261120120000_perfiles_rol.sql`):

- Tras `INSERT` en `auth.users`: confirma correo en `auth.users` si hace falta, inserta/actualiza `perfiles` con `rol = 'mesero'` por defecto.
- `SECURITY DEFINER`, `search_path = public`.
- Trigger: `on_auth_user_created` AFTER INSERT ON `auth.users`.

La migración `20261118200000_confirmar_correo_al_registrar.sql` es una versión intermedia del mismo trigger (sin columna `rol`); queda sobrescrita por la migración de roles.

---

### Permisos GRANT (sin RLS)

**Schema:** `USAGE` en `public` para `anon` y `authenticated`.

**Catálogos (CRUD para `anon` y `authenticated`, RLS desactivado):**

- `categorias`, `unidades`, `productos`, `cajas`, `recetas`, `receta_insumos`, `combo_componentes`

**Operación (solo `authenticated`, con RLS):**

- `perfiles`, `existencias`, `movimientos_inventario`, `ventas`, `venta_lineas`, `pagos`, `cancelaciones`

---

### Políticas RLS

RLS **habilitado** solo en:

| Tabla | Política | Rol | Operación | Regla |
|-------|----------|-----|-----------|-------|
| perfiles | `perfiles_authenticated_all` | authenticated | ALL | `USING (true)` / `WITH CHECK (true)` |
| existencias | `existencias_authenticated_all` | authenticated | ALL | idem |
| movimientos_inventario | `movimientos_authenticated_all` | authenticated | ALL | idem |
| ventas | `ventas_authenticated_all` | authenticated | ALL | idem |
| venta_lineas | `venta_lineas_authenticated_all` | authenticated | ALL | idem |
| pagos | `pagos_authenticated_all` | authenticated | ALL | idem |
| cancelaciones | `cancelaciones_authenticated_all` | authenticated | ALL | idem |

**Implicación:** cualquier usuario autenticado puede leer y modificar todas las filas de esas tablas. El **rol de negocio** (`mesero` vs `administrador`) no se aplica en Postgres; solo en el cliente Next.js.

---

## Roles de usuario y manejo en la aplicación

### Modelo de datos

- Identidad: **Supabase Auth** (`auth.users`).
- Perfil extendido: **`perfiles`**, misma `id` que el usuario Auth.
- Rol almacenado en **`perfiles.rol`**: `mesero` (default al registrarse) o `administrador` (promoción manual en SQL, ver comentario en migración).

### Lectura del rol

- `src/lib/roles.ts`: `obtenerRolPerfil()` consulta `perfiles.rol`; si falta o es inválido → `mesero`.
- `src/context/PerfilRolContext.tsx`: provee `rol` y `cargando` a la UI.

### Autorización en el cliente (no en RLS)

| Rol | Ruta de inicio | Rutas permitidas |
|-----|----------------|------------------|
| **mesero** | `/pedidos` | Prefijo `/pedidos` |
| **administrador** | `/` | `/`, `/catalogos/*`, `/inventario`, `/combos`, `/recetas` |

**Bloqueos explícitos para administrador:** `/pedidos`, `/ventas` (`src/lib/rutas-por-rol.ts`).

**Componentes:**

- `GuardaRol`: redirige si la ruta no está permitida para el rol; mesero en `/` → `/pedidos`.
- `LoginForm` / `GuardaPlataforma`: tras login, `destinoSeguroParaRol(next, rol)` respeta `?next=` solo si la ruta es segura y permitida.
- `BarraSesion` / `HomeContenido`: navegación y módulos filtrados por rol (`modulos` con `soloMesero` para Pedidos).

### Promover administrador (operación manual)

```sql
update public.perfiles set rol = 'administrador'
where id = (select id from auth.users where email = 'admin@ejemplo.com');
```

---

## Rutas y pantallas existentes

| Ruta | Archivo | Descripción | Acceso típico |
|------|---------|-------------|---------------|
| `/` | `src/app/page.tsx` | Inicio con tarjetas de módulos (`HomeContenido`) | Administrador |
| `/login` | `src/app/login/page.tsx` | Login y registro (`LoginForm`) | Público |
| `/pedidos` | `src/app/pedidos/page.tsx` | Punto de venta (`PuntoVenta`) | Mesero |
| `/ventas` | `src/app/ventas/page.tsx` | Redirección: mesero → `/pedidos`, admin → inicio | Legado |
| `/catalogos` | `src/app/catalogos/page.tsx` | Hub de catálogos | Admin |
| `/catalogos/categorias` | … | CRUD categorías | Admin |
| `/catalogos/unidades` | … | CRUD unidades | Admin |
| `/catalogos/productos` | … | CRUD productos | Admin |
| `/catalogos/cajas` | … | CRUD cajas | Admin |
| `/catalogos/lista` | … | Lista compartida de productos | Admin |
| `/inventario` | `src/app/inventario/page.tsx` | Entradas de inventario | Admin |
| `/combos` | `src/app/combos/page.tsx` | Editor de combos y componentes | Admin |
| `/recetas` | `src/app/recetas/page.tsx` | Recetas e insumos | Admin |
| `GET /api/venta-portada` | `src/app/api/venta-portada/route.ts` | Ilustración SVG/cache para artículos en venta | API |

Módulos documentados en `src/lib/modulos.ts` (estado `listo: true` en todos los listados arriba).

---

## Flujo de venta actual (módulo Pedidos)

Implementación principal: `src/components/ventas/PuntoVenta.tsx`.

### 1. Carga inicial

- Lee cajas activas, productos, componentes de combo, existencias.
- Si existe una venta con `estado = 'abierta'`, la reanuda con sus líneas.
- Carga ventas **cobradas** recientes para panel lateral y posible cancelación.

### 2. Abrir venta

- Requiere **caja** seleccionada.
- Solo una venta abierta a la vez.
- Insert en `ventas`: `estado = 'abierta'`, `total = 0`, folio autogenerado (`V-` + timestamp).

### 3. Armado del pedido

- Catálogo visual (productos y combos vendibles) con filtros y carrusel de combos.
- **Producto:** insert en `venta_lineas` con `precio_unitario` del catálogo; actualiza `ventas.total`.
- **Combo:** línea con `producto_id` del combo; precio según suma de componentes menos descuento (`src/lib/comboDescuento.ts`: 2 → 10 %, 3–4 → 20 %, 5+ → 30 %); `notas` describen el descuento.
- Valida stock disponible para combos (`combosDisponibles` según existencias de componentes).
- Líneas duplicadas (mismo producto, precio y notas) incrementan cantidad en lugar de duplicar fila.

### 4. Cobro

- Valida stock agregado por línea (productos directos; combos expanden a **componentes** vía `salidasInventarioPorLinea`).
- Insert en `pagos` (método, por defecto `efectivo`, monto = total).
- Actualiza `ventas` → `estado = 'cobrada'`.
- Por cada salida de inventario: insert `movimientos_inventario` con `tipo = 'salida_venta'` y `venta_id`; resta `existencias.cantidad` en cliente (la BD no actualiza existencias sola).
- Limpia venta abierta y recarga datos.

### 5. Cancelación (ventas cobradas)

- Modal de confirmación en dos pasos.
- Insert en `cancelaciones` con motivo opcional.
- Por cada componente afectado: movimiento `tipo = 'cancelacion'` con `venta_id` y **devolución** a `existencias`.
- `ventas.estado` → `cancelada`.

### 6. Inventario (relacionado)

- **Entradas:** pantalla Inventario → movimiento `tipo = 'entrada'` sin `venta_id` + suma en `existencias` (`EntradasInventario`).
- **Recetas:** definidas en módulo Recetas; el POS actual descuenta inventario por línea de venta según tipo producto/combo, no expande automáticamente recetas de productos `preparado` salvo que la lógica de salidas lo contemple en helpers de inventario del componente.

### Reglas de negocio en base (recordatorio)

- `ventas.estado` solo: `abierta` | `cobrada` | `cancelada`.
- Movimientos mal formados (entrada con venta, salida sin venta, cantidad ≤ 0) son rechazados por CHECK en Postgres.
- **`existencias` no se mantienen solas:** toda consistencia depende de las pantallas al insertar movimientos y actualizar `existencias`.

---

## Migraciones (orden)

1. `20261118120000_cascaron.sql` — tablas, grants, RLS operativas, trigger inicial de perfiles  
2. `20261118130000_productos_fkeys.sql` — FK productos → categorías, unidades  
3. `20261118140000_combo_componentes_fkeys.sql` — FK y unicidad combos  
4. `20261118150000_recetas_fkeys.sql` — FK recetas e insumos  
5. `20261118200000_confirmar_correo_al_registrar.sql` — confirmación de correo al registrarse  
6. `20261120120000_perfiles_rol.sql` — columna `rol`, trigger definitivo con mesero por defecto  

---

*Última revisión: alineada con el árbol y migraciones del repositorio Blue POS 2.0.*