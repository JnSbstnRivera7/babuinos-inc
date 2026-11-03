import { formatCOP, getColeccion, porColeccion, type Coleccion, type Product } from "@/lib/products";
import TELAS from "./drop-telas.json";

/* ════════════════════════════════════════════════════════════
   /selva — el tendedero en la selva de cemento.

   Toda la ropa, por secciones: Expedición y Fundadores cuelgan arriba (se les
   pinta la espalda con aerosol) y las Básicas en un tendedero de abajo (se
   tiñen). El orden y los textos de cada sección salen del catálogo.

   Las fotos con transparencia, alineadas por el cuello, y el color de cada
   tela salen de `py -I scripts/preparar_drop.py`. Una pieza sin preparar no
   cuelga: así una pieza nueva no rompe la página, solo no aparece.
   ════════════════════════════════════════════════════════════ */

type Tela = { tela: string; pinzas: number[][] };
const PREPARADAS = TELAS as Record<string, Tela>;

export interface PiezaSelva {
  slug: string;
  nombre: string;
  desc: string;
  precio: string;
  /** Color de la tela: la espalda antes del aerosol. */
  tela: string;
  /** Donde agarran las pinzas, en coordenadas de la textura (u, v desde abajo). */
  pinzas: [number, number][];
  /** Las básicas cuelgan abajo y se tiñen; las estampadas, arriba, y se pintan. */
  basica: boolean;
}

export interface SeccionSelva {
  key: Coleccion;
  titulo: string;
  lema: string;
  piezas: PiezaSelva[];
}

const ORDEN: Coleccion[] = ["expedicion", "fundadores", "basicas"];

function aPieza(p: Product): PiezaSelva {
  return {
    slug: p.slug,
    nombre: p.name,
    desc: p.desc,
    precio: formatCOP(p.price ?? 0),
    tela: PREPARADAS[p.slug].tela,
    pinzas: PREPARADAS[p.slug].pinzas.map(([u, v]) => [u, v] as [number, number]),
    basica: p.category === "basica",
  };
}

export const SECCIONES_SELVA: SeccionSelva[] = ORDEN.map((key) => {
  const c = getColeccion(key);
  return {
    key,
    titulo: c.label,
    lema: c.tagline,
    piezas: porColeccion(key)
      .filter((p) => PREPARADAS[p.slug])
      .map(aPieza),
  };
}).filter((s) => s.piezas.length > 0);

/**
 * El recorrido de la página, tramo por tramo. Lo leen igual la página (un
 * bloque del DOM por tramo) y la escena (adónde va la cámara en cada uno).
 */
export type Tramo =
  | { tipo: "entrada" }
  | { tipo: "seccion"; seccion: number }
  | { tipo: "pieza"; seccion: number; pieza: number }
  | { tipo: "salida" };

export function tramosSelva(secciones: SeccionSelva[]): Tramo[] {
  const tramos: Tramo[] = [{ tipo: "entrada" }];
  secciones.forEach((s, i) => {
    tramos.push({ tipo: "seccion", seccion: i });
    s.piezas.forEach((_, j) => tramos.push({ tipo: "pieza", seccion: i, pieza: j }));
  });
  tramos.push({ tipo: "salida" });
  return tramos;
}

/** Las fotos de cada lado: la grande flota frente a la cámara; m y s cuelgan. */
export function fotoSelva(slug: string, lado: "frente" | "espalda", tamano: "" | "m" | "s" = ""): string {
  return `/brand/drop/${slug}-${lado}${tamano ? `-${tamano}` : ""}.webp`;
}
