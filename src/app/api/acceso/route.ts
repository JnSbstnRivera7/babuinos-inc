import { NextResponse } from "next/server";
import { COOKIE_ACCESO, DURACION_ACCESO_S, claveCorrecta, nuevaCookieAcceso } from "@/lib/acceso";

/**
 * Lo pide la página cerrada al escribir la clave (ver src/lib/acceso.ts). Es la
 * única ruta que el candado de src/proxy.ts deja pasar sin la cookie.
 *
 * Responde JSON a la página (que recarga si sale bien). Si llega un formulario
 * sin JavaScript, que pide HTML, contesta con una redirección al inicio.
 */
export async function POST(request: Request) {
  const pideHtml = request.headers.get("accept")?.includes("text/html") ?? false;
  const datos = await request.formData().catch(() => null);
  const intento = String(datos?.get("clave") ?? "");
  const cookie = claveCorrecta(intento) ? nuevaCookieAcceso() : null;

  if (!cookie) {
    // Una clave mala tarda: frena a quien quiera probar miles seguidas.
    await new Promise((r) => setTimeout(r, 1200));
    return pideHtml
      ? NextResponse.redirect(new URL("/", request.url), 303)
      : NextResponse.json({ ok: false }, { status: 401 });
  }

  const res = pideHtml
    ? NextResponse.redirect(new URL("/", request.url), 303)
    : NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_ACCESO, cookie, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_ACCESO_S,
  });
  return res;
}
