"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { LinkPorIntencion } from "@/components/ui/LinkPorIntencion";
import { fotoSelva, tramosSelva, type SeccionSelva } from "@/lib/selva";
import type { Escena } from "./escena";
import s from "./selva.module.css";

const BOTON =
  "font-mono inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-7 text-[0.76rem] font-bold tracking-[0.1em] uppercase transition hover:-translate-y-0.5 hover:brightness-95";
const ACENTO = { backgroundColor: "var(--accent)", color: "var(--accent-ink)" };

const seg = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const dos = (n: number) => String(n).padStart(2, "0");

/**
 * Toda la ropa colgada en la selva de cemento, por secciones.
 *
 * La página son tramos: la entrada, y por cada sección su portada y una pieza
 * por tramo, y el cierre. El scroll da una posición de lectura (tramo + avance
 * dentro del tramo) que mueve la escena 3D y enciende el texto de lo que está
 * al frente. three.js se baja solo aquí y solo si hay WebGL y nadie pidió
 * reducir el movimiento; si no, los mismos tramos se leen como una página
 * normal, con la foto de cada pieza.
 */
export function SelvaDrop({ secciones }: { secciones: SeccionSelva[] }) {
  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const indice = useRef<HTMLElement>(null);
  const tramos = useMemo(() => tramosSelva(secciones), [secciones]);
  const total = secciones.reduce((n, sec) => n + sec.piezas.length, 0);

  useEffect(() => {
    const el = raiz.current;
    const canvas = lienzo.current;
    if (!el || !canvas) return;
    const bloques = Array.from(el.querySelectorAll<HTMLElement>("[data-tramo]"));
    const textos = bloques.map((b) => b.querySelector<HTMLElement>("[data-texto]"));
    const botones = Array.from(indice.current?.querySelectorAll<HTMLElement>("[data-ir]") ?? []);
    let inicio = 0;
    let bordes: number[] = [];

    const medir = () => {
      inicio = el.getBoundingClientRect().top + window.scrollY;
      bordes = bloques.map((b) => b.getBoundingClientRect().top + window.scrollY - inicio);
      bordes.push(el.offsetHeight);
    };

    // Se lee en la mitad de la pantalla: al entrar la posición es 0.5.
    const posicion = () => {
      const c = window.scrollY - inicio + window.innerHeight / 2;
      for (let k = 0; k < bloques.length; k++) {
        if (c < bordes[k + 1] || k === bloques.length - 1) return k + seg(c, bordes[k], bordes[k + 1]);
      }
      return 0.5;
    };

    const marcarIndice = (P: number) => {
      const tramo = tramos[Math.min(tramos.length - 1, Math.max(0, Math.floor(P)))];
      const activa = "seccion" in tramo ? tramo.seccion : -1;
      botones.forEach((b, i) => {
        if (i === activa) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      });
    };

    const pintarTextos = (P: number) => {
      textos.forEach((t, k) => {
        if (!t) return;
        const tramo = tramos[k];
        const L = P - k;
        let op: number;
        if (tramo.tipo === "entrada") op = 1 - seg(P, 0.72, 0.92);
        else if (tramo.tipo === "seccion") op = seg(L, 0.12, 0.3) * (1 - seg(L, 0.72, 0.9));
        else if (tramo.tipo === "pieza") op = seg(L, 0.4, 0.48) * (1 - seg(L, 0.8, 0.88));
        else op = seg(L, 0.12, 0.32);
        t.style.opacity = op.toFixed(3);
        t.style.transform = `translateY(${((1 - op) * 14).toFixed(1)}px)`;
        t.style.visibility = op < 0.01 ? "hidden" : "visible";
      });
      marcarIndice(P);
      if (indice.current) {
        const op = seg(P, 0.85, 1.1) * (1 - seg(P, tramos.length - 0.9, tramos.length - 0.6));
        indice.current.style.opacity = op.toFixed(3);
        indice.current.style.visibility = op < 0.01 ? "hidden" : "visible";
      }
    };

    medir();
    // Sin 3D (movimiento reducido): el índice igual marca la sección.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const marcar = () => marcarIndice(posicion());
      marcar();
      window.addEventListener("scroll", marcar, { passive: true });
      return () => window.removeEventListener("scroll", marcar);
    }
    if (!document.createElement("canvas").getContext("webgl2")) {
      el.classList.remove(s.tres);
      return;
    }

    let escena: Escena | null = null;
    let vivo = true;
    const alScroll = () => {
      const P = posicion();
      if (escena) escena.irA(P);
      else pintarTextos(P);
    };
    const alCambiar = () => {
      medir();
      alScroll();
    };
    // En computador el cursor mueve un poco la cámara y sopla sobre la ropa.
    const cursor = window.matchMedia("(pointer: fine)").matches;
    const alMover = (e: PointerEvent) =>
      escena?.puntero((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    const alSalir = () => escena?.puntero(null);
    pintarTextos(posicion());
    window.addEventListener("scroll", alScroll, { passive: true });
    window.addEventListener("resize", alCambiar);
    if (cursor) {
      window.addEventListener("pointermove", alMover, { passive: true });
      document.documentElement.addEventListener("pointerleave", alSalir);
    }

    const movil = window.matchMedia("(max-width: 767px)").matches;
    const fuente = `${getComputedStyle(document.documentElement).getPropertyValue("--font-anton").trim() || "Impact"}, Impact, sans-serif`;
    import("./escena")
      .then(({ crearEscena }) =>
        crearEscena(canvas, {
          secciones,
          tramos,
          movil,
          fuente,
          fondo: movil ? "/brand/jungle/concrete-jungle-mobile.webp" : "/brand/jungle/concrete-jungle.webp",
          alCuadro: pintarTextos,
          alEstarLista: () => el.classList.add(s.lista),
        }),
      )
      .then((e) => {
        if (!vivo) return e.destruir();
        escena = e;
        e.irA(posicion(), true);
      })
      .catch(() => {
        // Sin 3D: los mismos tramos quedan como página normal.
        if (vivo) el.classList.remove(s.tres);
      });

    return () => {
      vivo = false;
      window.removeEventListener("scroll", alScroll);
      window.removeEventListener("resize", alCambiar);
      window.removeEventListener("pointermove", alMover);
      document.documentElement.removeEventListener("pointerleave", alSalir);
      escena?.destruir();
    };
  }, [secciones, tramos]);

  /** El índice lleva al centro de la portada de la sección. */
  const irASeccion = (i: number) => {
    const b = raiz.current?.querySelector<HTMLElement>(`[data-portada="${i}"]`);
    if (!b) return;
    const r = b.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + r.height / 2 - window.innerHeight / 2, behavior: "smooth" });
  };

  return (
    <div ref={raiz} className={`${s.raiz} ${s.tres}`}>
      <canvas ref={lienzo} className={s.lienzo} aria-hidden />
      <div className={s.velo} aria-hidden />

      <nav ref={indice} aria-label="Secciones" className={s.indice}>
        <ol>
          {secciones.map((sec, i) => (
            <li key={sec.key}>
              <button type="button" data-ir={i} onClick={() => irASeccion(i)}>
                <span className={s.indiceNumero}>{dos(i + 1)}</span>
                <span className={s.indiceNombre}>{sec.titulo}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section data-tramo className={`${s.tramo} ${s.entrada}`}>
        <div data-texto className={s.texto}>
          <p className="eyebrow text-[var(--accent)]">Babuinos Inc · Toda la ropa</p>
          <h1 className="font-condensed mt-3 text-[clamp(3.2rem,11vw,8rem)] text-cream">Selva de cemento</h1>
          <p className="mt-4 max-w-md text-cream/80">
            {total} piezas en {secciones.length} secciones, colgadas donde nacieron: entre el concreto y la selva.
            Baja y míralas de cerca.
          </p>
          <p className="eyebrow mt-8 text-cream/60">Desliza ↓</p>
        </div>
      </section>

      {secciones.map((sec, i) => (
        <div key={sec.key} className={s.seccion}>
          <section
            data-tramo
            data-portada={i}
            className={`${s.tramo} ${s.portada}`}
            aria-labelledby={`selva-${sec.key}`}
          >
            <div data-texto className={s.texto}>
              <p className="eyebrow text-[var(--accent)]">
                Sección {i + 1} de {secciones.length}
              </p>
              <h2 id={`selva-${sec.key}`} className="font-condensed mt-2 text-[clamp(3rem,10vw,7.5rem)] text-cream">
                {sec.titulo}
              </h2>
              <p className="mt-3 max-w-md text-cream/80">{sec.lema}</p>
            </div>
          </section>

          {sec.piezas.map((p, j) => (
            <section
              key={p.slug}
              data-tramo
              className={`${s.tramo} ${p.basica ? s.basica : ""}`}
              aria-labelledby={`selva-${p.slug}`}
            >
              <div data-texto className={s.texto}>
                <p className="eyebrow text-[var(--accent)]">
                  {dos(j + 1)} / {dos(sec.piezas.length)} · {sec.titulo}
                </p>
                <h3 id={`selva-${p.slug}`} className="font-condensed mt-2 text-[clamp(2.4rem,6vw,4.4rem)] text-cream">
                  {p.nombre}
                </h3>
                <p className={`mt-3 max-w-sm text-cream/80 ${s.desc}`}>{p.desc}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                  {/* Aquí sí por intención, aunque las fichas sean camino de compra: los
                      24 textos van fijos en pantalla (ocultos, pero "visibles" para Next)
                      y con el Link normal se precargaban las 24 fichas al entrar, 346 KB. */}
                  <LinkPorIntencion href={`/producto/${p.slug}`} className={BOTON} style={ACENTO}>
                    Ver ficha
                  </LinkPorIntencion>
                  <span className="font-mono text-sm text-cream/85">{p.precio}</span>
                </div>
              </div>
              {/* Solo se ve sin 3D; oculta no se descarga (loading="lazy"). Ya sale
                  preparada a 512 px por scripts/preparar_drop.py: next/image no gana nada.
                  De las estampadas, la espalda (ahí está el gráfico); de las básicas, el frente. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className={s.foto}
                src={fotoSelva(p.slug, p.basica ? "frente" : "espalda", "m")}
                alt={`${p.nombre}, ${p.basica ? "el frente" : "la espalda"}`}
                width={512}
                height={512}
                loading="lazy"
                decoding="async"
              />
            </section>
          ))}
        </div>
      ))}

      <section data-tramo className={`${s.tramo} ${s.salida}`}>
        <div data-texto className={s.texto}>
          <p className="eyebrow text-[var(--accent)]">Babuinos Inc</p>
          <h2 className="font-condensed mt-2 text-[clamp(2.6rem,7vw,5rem)] text-cream">Elige la tuya</h2>
          <p className="mx-auto mt-3 max-w-md text-cream/80">
            Se estampa por pedido y el pago se cierra por WhatsApp.
          </p>
          <Link href="/tienda" className={`mt-6 ${BOTON}`} style={ACENTO}>
            Ver la tienda
          </Link>
        </div>
      </section>
    </div>
  );
}
