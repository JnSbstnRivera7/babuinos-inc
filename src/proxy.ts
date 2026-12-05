import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ACCESO, accesoValido } from "@/lib/acceso";
import { PAGINA_CERRADA } from "@/lib/pagina-cerrada";

/**
 * Candado de la tienda (5-dic-2026): sin la cookie de acceso, TODA ruta
 * responde con la página verde de "404 Not Found", con estado 404 de verdad
 * para que los buscadores saquen la tienda. Con la cookie (se gana con la clave,
 * tocando el logo) todo funciona como siempre. Ver src/lib/acceso.ts.
 *
 * Quedan fuera del candado, por el matcher, los archivos estáticos y lo que la
 * propia página cerrada necesita (/cerrado). Las fotos de /brand, el video y la
 * música quedan fuera A PROPÓSITO: el optimizador de imágenes de Next pide las
 * fotos por dentro y sin la cookie, así que con el candado encima la tienda
 * abierta salía sin fotos. Son archivos sueltos; sin las páginas no hay tienda.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // La única ruta abierta: donde se escribe la clave.
  if (pathname === "/api/acceso") return NextResponse.next();

  // Volver a cerrar en este aparato.
  if (pathname === "/salir") {
    const res = NextResponse.redirect(new URL("/", request.url));
    res.cookies.delete(COOKIE_ACCESO);
    return res;
  }

  if (accesoValido(request.cookies.get(COOKIE_ACCESO)?.value)) return NextResponse.next();

  return new NextResponse(PAGINA_CERRADA, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|cerrado/|brand/|video/|music/|icons/|favicon\\.ico).*)"],
};
