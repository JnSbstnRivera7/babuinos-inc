import type { Metadata } from "next";
import { Shell } from "@/components/layout/Shell";
import { SelvaDrop } from "@/components/selva/SelvaDrop";
import { SECCIONES_SELVA } from "@/lib/selva";

const DESCRIPCION =
  "Toda la ropa de Babuinos colgada en la selva de cemento: Expedición, Fundadores y Básicas, pieza por pieza.";

export const metadata: Metadata = {
  title: "Selva de cemento — Babuinos Inc",
  description: DESCRIPCION,
  robots: { index: false },
  openGraph: {
    title: "Selva de cemento — Babuinos Inc",
    description: DESCRIPCION,
    url: "/selva",
    siteName: "Babuinos Inc",
    locale: "es_CO",
    type: "website",
  },
};

/**
 * /selva — el tendedero en la selva de cemento. Es un easter egg (lo pidió
 * Juan): solo se llega escribiendo la ruta. Nada la enlaza, no está en el
 * sitemap y no sale en buscadores; tampoco va en robots.txt, que lo lee
 * cualquiera.
 */
export default function SelvaPage() {
  return (
    <Shell>
      <SelvaDrop secciones={SECCIONES_SELVA} />
    </Shell>
  );
}
