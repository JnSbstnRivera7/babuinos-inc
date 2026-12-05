/* ════════════════════════════════════════════════════════════
   BABUINOS INC — Acceso privado (la tienda está cerrada al público)

   Desde el 5-dic-2026 la tienda ya no vende: Juan salió de Babuinos y la
   deja como muestra de su trabajo. El público ve "404 Not Found" en todas
   las rutas (src/proxy.ts); quien sabe la clave entra con una cookie firmada.

   Dos variables de entorno, solo del servidor (ninguna es NEXT_PUBLIC):
   - ACCESO_CLAVE: la clave que se escribe al tocar el logo de la página cerrada.
   - ACCESO_SECRETO: con qué se firma la cookie. Cambiarlo cierra todas las
     sesiones abiertas.
   Si falta alguna, NADIE entra: falla cerrado.
   ════════════════════════════════════════════════════════════ */

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE_ACCESO = "bbn_acceso";
/** 30 días: la clave se escribe una vez al mes por aparato. */
export const DURACION_ACCESO_S = 60 * 60 * 24 * 30;

const VERSION = "v1";

function secreto(): string | null {
  const s = process.env.ACCESO_SECRETO;
  return s && s.length >= 32 ? s : null;
}

function firmar(datos: string, clave: string): string {
  return createHmac("sha256", clave).update(datos).digest("base64url");
}

/** Compara en tiempo constante. Va por los hash: así los dos lados miden lo mismo. */
function iguales(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** ¿Es la clave de acceso? Sin ACCESO_CLAVE configurada, nunca. */
export function claveCorrecta(intento: string): boolean {
  const clave = process.env.ACCESO_CLAVE;
  if (!clave || !intento) return false;
  return iguales(intento.trim(), clave);
}

/** Valor de la cookie: "v1.<vence en segundos>.<firma>". Null si no hay secreto. */
export function nuevaCookieAcceso(ahora = Date.now()): string | null {
  const s = secreto();
  if (!s) return null;
  const datos = `${VERSION}.${Math.floor(ahora / 1000) + DURACION_ACCESO_S}`;
  return `${datos}.${firmar(datos, s)}`;
}

/** ¿La cookie la firmamos nosotros y todavía no vence? */
export function accesoValido(valor: string | undefined, ahora = Date.now()): boolean {
  const s = secreto();
  if (!s || !valor) return false;
  const partes = valor.split(".");
  if (partes.length !== 3 || partes[0] !== VERSION) return false;
  const [version, vence, firma] = partes;
  if (!/^\d+$/.test(vence) || Number(vence) * 1000 < ahora) return false;
  return iguales(firma, firmar(`${version}.${vence}`, s));
}
