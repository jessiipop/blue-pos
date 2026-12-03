import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const path = resolve(process.cwd(), ".env.local");
  const text = readFileSync(path, "utf8");
  const env = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return env;
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = env.NEXT_PUBLIC_ACCESO_LIBRE_EMAIL;
const password = env.NEXT_PUBLIC_ACCESO_LIBRE_PASSWORD;

if (!url || !key || !email || !password) {
  console.error("Faltan variables en .env.local");
  process.exit(1);
}

const authRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: key, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const authJson = await authRes.json();
if (!authRes.ok) {
  console.error("Auth:", authJson.error_description ?? authJson.msg ?? authRes.status);
  process.exit(1);
}
const token = authJson.access_token;

async function rest(path, options = {}) {
  return fetch(`${url}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
}

await rest("/rest/v1/config_domicilio?id=eq.1", {
  method: "PATCH",
  headers: { Prefer: "return=minimal" },
  body: JSON.stringify({ recibiendo_pedidos: true }),
});

const prodRes = await rest(
  "/rest/v1/productos?activo=eq.true&tipo=in.(directo,preparado,combo)&select=id&limit=20",
);
const productos = await prodRes.json();
if (!prodRes.ok || !productos?.length) {
  console.error("Productos:", prodRes.status, productos);
  process.exit(1);
}

const cfgRes = await rest("/rest/v1/config_domicilio?id=eq.1&select=codigos_postales");
const [cfg] = await cfgRes.json();
const cps = cfg?.codigos_postales?.length ? cfg.codigos_postales : ["06600"];

const cantidad = Number(process.argv[2] ?? 6);
let ok = 0;

for (let i = 0; i < cantidad; i++) {
  const producto_id = productos[i % productos.length].id;
  const cp = cps[i % cps.length];
  const sufijo = `${Date.now()}-${i}`;
  const rpcRes = await rest("/rest/v1/rpc/crear_pedido_domicilio", {
    method: "POST",
    body: JSON.stringify({
      items: [{ producto_id, cantidad: 1 }],
      contacto: {
        nombre_contacto: `Prueba ${sufijo}`,
        telefono: "5559876543",
        calle: "Av. Insurgentes Sur",
        numero: "1234",
        colonia: "Del Valle",
        cp,
        referencias: "seed script",
        notas: "Tablero kanban",
      },
      metodo_pago: i % 2 === 0 ? "efectivo" : "tarjeta",
      paga_con: i % 2 === 0 ? 2000 : null,
    }),
  });
  if (!rpcRes.ok) {
    const err = await rpcRes.json();
    console.error(`Pedido ${i + 1}:`, err.message ?? rpcRes.status);
  } else {
    ok++;
  }
}

console.log(`Creados ${ok}/${cantidad} pedidos pendientes.`);