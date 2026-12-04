import {
  HEADER_PLATAFORMA,
  plataformaDesdeHost,
  rutaBloqueadaEnDelivery,
  rutaBloqueadaEnTienda,
  rutaExclusivaDelivery,
  rutaExclusivaTienda,
  rutaInternaDelivery,
  rutaInternaTienda,
  rutaServidaEnHostDelivery,
  rutaServidaEnHostTienda,
  urlBaseDelivery,
  urlBaseTienda,
  urlLoginCentral,
  type Plataforma,
} from "@/lib/plataforma";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

const COOKIE_PLATAFORMA = "hl-plataforma";

function withPlataforma(
  response: NextResponse,
  plataforma: Plataforma,
): NextResponse {
  response.headers.set(HEADER_PLATAFORMA, plataforma);
  response.cookies.set(COOKIE_PLATAFORMA, plataforma, {
    path: "/",
    sameSite: "lax",
  });
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/") || pathname.startsWith("/t/")) {
    const plataforma = plataformaDesdeHost(request.headers.get("host"));
    return withPlataforma(NextResponse.next(), plataforma);
  }

  if (pathname.startsWith("/d/")) {
    const plataforma = plataformaDesdeHost(request.headers.get("host"));
    if (plataforma !== "delivery") {
      return withPlataforma(new NextResponse(null, { status: 404 }), plataforma);
    }
    return withPlataforma(NextResponse.next(), plataforma);
  }

  const plataforma = plataformaDesdeHost(request.headers.get("host"));

  if (plataforma === "tienda") {
    if (pathname === "/login") {
      const next = request.nextUrl.searchParams.get("next");
      const destino = new URL(
        urlLoginCentral({
          nextPath: next,
          origen: "tienda",
        }),
      );
      return NextResponse.redirect(destino);
    }

    if (rutaBloqueadaEnTienda(pathname)) {
      return withPlataforma(
        new NextResponse(null, { status: 404 }),
        plataforma,
      );
    }

    if (!rutaServidaEnHostTienda(pathname)) {
      return withPlataforma(
        new NextResponse(null, { status: 404 }),
        plataforma,
      );
    }

    const interna = rutaInternaTienda(pathname);
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = interna;
    return withPlataforma(NextResponse.rewrite(rewriteUrl), plataforma);
  }

  if (plataforma === "delivery") {
    if (pathname === "/login") {
      const next = request.nextUrl.searchParams.get("next");
      const destino = new URL(
        urlLoginCentral({
          nextPath: next,
          origen: "delivery",
        }),
      );
      return NextResponse.redirect(destino);
    }

    if (rutaBloqueadaEnDelivery(pathname)) {
      return withPlataforma(
        new NextResponse(null, { status: 404 }),
        plataforma,
      );
    }

    if (!rutaServidaEnHostDelivery(pathname)) {
      return withPlataforma(
        new NextResponse(null, { status: 404 }),
        plataforma,
      );
    }

    const interna = rutaInternaDelivery(pathname);
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = interna;
    return withPlataforma(NextResponse.rewrite(rewriteUrl), plataforma);
  }

  if (pathname === "/t" || pathname.startsWith("/t/")) {
    return withPlataforma(new NextResponse(null, { status: 404 }), plataforma);
  }

  if (pathname === "/d" || pathname.startsWith("/d/")) {
    return withPlataforma(new NextResponse(null, { status: 404 }), plataforma);
  }

  // Host POS: redirigir rutas de tienda al host tienda
  if (rutaExclusivaTienda(pathname)) {
    const destino = new URL(pathname, urlBaseTienda());
    destino.search = request.nextUrl.search;
    return NextResponse.redirect(destino);
  }

  if (rutaExclusivaDelivery(pathname)) {
    const destino = new URL(pathname, urlBaseDelivery());
    destino.search = request.nextUrl.search;
    return NextResponse.redirect(destino);
  }

  return withPlataforma(NextResponse.next(), plataforma);
}