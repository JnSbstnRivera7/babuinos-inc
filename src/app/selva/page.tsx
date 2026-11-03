import type { Metadata } from "next";
import { Shell } from "@/components/layout/Shell";
import { SelvaDrop } from "@/components/selva/SelvaDrop";
import { SECCIONES_SELVA } from "@/lib/selva";

const DESCRIPCION =
  "Toda la ropa de Babuinos colgada en la selva de cemento: Expedición, Fundadores y Básicas, pieza por pieza.";

export const metadata: Metadata = {
  title: "Selva de cemento — Babuinos Inc",
  description: DESCRIPCION,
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
 * /selva — el tendedero en la selva de cemento. No está enlazada desde el menú
 * todavía: es Juan quien decide dónde entra (y si reemplaza algo del home).
 */
export default function SelvaPage() {
  return (
    <Shell>
      <SelvaDrop secciones={SECCIONES_SELVA} />
    </Shell>
  );
}
