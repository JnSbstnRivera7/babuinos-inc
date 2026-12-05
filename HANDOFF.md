# HANDOFF — Babuinos Inc (la tienda)

**Para retomar en un chat nuevo: lee este archivo entero antes de tocar nada.**
Casi cada párrafo de la sección de trampas es un error que ya se pagó con horas.

> ### ⚠️ Antes que nada: [AGENTS.md](AGENTS.md)
> Babuinos es **personal de Juan**, no de Windmar Home. GitHub `JnSbstnRivera7`,
> Vercel `jn-sbstn-s-projects`. El `git push` normal da **403** porque el `gh` de
> esta máquina está logueado con la cuenta de la empresa. Está todo explicado ahí.

---

## 0. Estado, en una frase

**CERRADA AL PÚBLICO desde el 5-dic-2026.** Juan salió de Babuinos (ya les avisó
a los socios) y deja la tienda como muestra de su trabajo: quien entra ve una
página verde con "404 Not Found" en CUALQUIER ruta, con estado 404 de verdad.
El logo de arriba a la izquierda es la puerta: al tocarlo pide la clave, y con
ella todo funciona como antes (tienda, pocillos, `/selva`, el juego). Ver
"La tienda cerrada" en la sección 3.

Por dentro sigue igual: **24 piezas** en tres tandas, catálogo en código,
checkout por WhatsApp y panel `/admin`, con Next 16.4.6 (5-dic: 0 avisos de
seguridad en las dependencias de producción; los que quedan son de las
herramientas de desarrollo, como ESLint).

- 🌐 https://babuinos-inc.vercel.app
- 💻 https://github.com/JnSbstnRivera7/babuinos-inc

---

## 1. Por dónde entrar a cada cosa

| Quiero… | Archivo |
| --- | --- |
| La regla de cuentas y el push | [AGENTS.md](AGENTS.md) |
| Qué falta y qué decidir | [PENDIENTES.md](PENDIENTES.md) ← **empieza aquí** |
| El plan por fases y lo ya hecho | [ROADMAP.md](ROADMAP.md) |
| Hallazgos de UI/UX medidos | [AUDITORIA-UX.md](AUDITORIA-UX.md) |
| Concepto, arquitectura, pipeline de fotos | [README.md](README.md) |
| Claves (PAT, Vercel, Supabase, admin) | `CREDENCIALES.local.md` · **local, no se sube** |

```bash
npm run dev          # desarrollo
npm run build        # OJO: deja un .next que luego el dev sirve como si fuera suyo
py scripts/ingest_camisas.py --dry-run    # ingesta de fotos, simulación
node scripts/medir-pagina.mjs https://babuinos-inc.vercel.app/tienda   # cuánto se baja, prefetch incluido
```

---

## 2. El catálogo

**Fuente única: `src/lib/products.ts`.** Ahí viven las piezas, los colores, las
ediciones y los precios (`PRECIO`: básica 60.000, estampada 80.000 COP).

Tres **colecciones**, que no es lo mismo que la categoría: la categoría dice
QUÉ es la prenda (`basica` / `estampada`) y la colección dice CUÁNDO salió.

| Colección | Piezas | Dónde se ve |
| --- | --- | --- |
| **Expedición** (16-oct-2026) | 8 | fija en la tienda |
| **Básicas** | 6 | fija en la tienda |
| **Fundadores** | 10 | al final, detrás de la cinta del archivo (tarjeta con fotos y rebobinado VHS); arriba hay un atajo, y `/tienda#archivo` llega con ella abierta |

**La colección NO se escribe pieza por pieza.** La pone `PRODUCTS` según el
arreglo del que venga (`conColeccion`), para que no haya forma de que una
quede con la etiqueta de otra al copiar y pegar.

**El tallaje no vive en el código**: se edita en `/admin` y llega de Supabase
(`product_stock`). `TALLAS_STD` es sólo el respaldo de las que nadie cargó.

### Pocillos (`/pocillos`)

No son piezas del catálogo: se estampan con el diseño de cada cliente, así que
no pasan por el carrito y la página entera manda a WhatsApp, con el color
elegido ya escrito en el mensaje. Todo lo editable está en
`src/lib/pocillos.ts` (colores, diseños de clientes y el mensaje). Aparece en
el menú (categoría con etiqueta "Nuevo"), en el footer y al final de `/tienda`;
el home no se toca (ver decisiones).

- **Material** en `MATERIAL/Pocillos` (fuera del repo). Las fotos van a WebP en
  `public/brand/pocillos/` y el spot a `public/video/pocillos*.{webm,mp4}`:
  720p para computador y 480p para celular, **sin pista de audio** (`-an`).
- **El video no está en el HTML del servidor**: lo monta el cliente después de
  mirar "reducir movimiento" y ahorro de datos, y se pausa fuera de pantalla.
- Los diseños de clientes se ven los tres en **una sola imagen** (pedido de
  Juan: sueltos ocupaban casi tres pantallas en el celular). La arma
  `py -I scripts/collage_pocillos.py`; si cambia un diseño, se corre de nuevo
  y se copian a `COLLAGE_DISENOS` las zonas que imprime.
- La imagen de compartir es un archivo fijo, `src/app/pocillos/opengraph-image.jpg`.

### `/selva` — toda la ropa colgada en la selva de cemento (easter egg, en vivo desde el 3-nov)

Página en 3D (three.js) con las 24 piezas **por secciones**, en el orden de `COLECCIONES`:
Expedición y Fundadores cuelgan de un tendedero arriba, separadas por una columna de concreto con
el nombre de la sección en esténcil; las Básicas cuelgan de otro tendedero abajo y el recorrido
baja al final y vuelve por ellas. Cada sección abre con su portada, tiene su luz (atardecer, hora
azul, mañana) y un índice a la derecha (en computador) para saltar entre secciones.
**Es un easter egg** (lo decidió Juan): solo se llega escribiendo `/selva`. Nada la enlaza, no
está en el sitemap y lleva noindex. **No ponerla en robots.txt**: ese archivo lo lee cualquiera.

- Al llegar a cada estampada: se abren las pinzas, flota hacia la cámara, gira y la espalda se
  pinta en pasadas de aerosol; vuelve a la cuerda y las pinzas se cierran de golpe. Las básicas
  cuelgan en algodón crudo y el tinte sube desde el ruedo. Ambiente: el viento sopla más fuerte
  cuanto más rápido se baja, en computador el cursor mueve la cámara y sopla sobre la ropa, el
  fondo se desenfoca cuando una camiseta flota, haces de luz y polvo.
- Código: `src/app/selva/page.tsx` y `src/components/selva/` (`SelvaDrop.tsx`: tramos, scroll,
  textos e índice; `escena.ts`: la escena; `selva.module.css`), con los datos en
  `src/lib/selva.ts` (secciones y tramos: lo leen igual la página y la cámara).
- Fotos: `py -I scripts/preparar_drop.py` recorta todas las de `public/brand/products` con
  transparencia y alineadas por el cuello en `public/brand/drop/`, en tres tamaños: 1024 (la que
  flota), `-m` 512 y `-s` 256 (colgadas, computador y celular; solo el frente). Escribe el color
  de cada tela en `src/lib/drop-telas.json`. Excepciones del recorte: las básicas claras usan la
  silueta de la Tinta Explorador, California Rasta Kid va por brillo, Vinland Saga por textura,
  y a las prendas claras (Rottweiler) no se les quitan los blancos. En las oscuras, además del halo,
  sale la sombra gris que algunos mockups dejan pegada al ruedo y las mangas (`quitar_filo_claro`:
  lo claro y sin color que toca la orilla, hasta 40 px), y la etiqueta BABUINOS del cuello se
  devuelve (`devolver_cuello`): queda a menos de 15 px del escote y la limpieza la borraba. Para
  revisar un recorte, mirarlo grande sobre fondo oscuro: a 512 px el filo no se ve. Pieza sin
  preparar no cuelga.
- La foto grande se baja solo para la pieza en turno y sus vecinas, y se suelta al alejarse.
- three.js se baja SOLO en esta ruta, por import dinámico, y solo si hay WebGL y nadie pidió
  reducir el movimiento; si no, los mismos tramos se ven como página normal con la foto de cada pieza.
- "Ver ficha" va con `LinkPorIntencion`: los 24 textos están fijos en pantalla (ocultos) y con el
  `Link` normal se precargaban las 24 fichas al entrar (346 KB).
- Peso con `next start` (3-nov): celular 1,76 MB y computador 2,18 MB; JS 1057 KB en crudo (el
  paquete de la escena con three, ~515 KB, solo aquí). La tienda no cambia: 578 KB de JS.
- **Para verla moverse, el panel del navegador no sirve** (no corre frames): `node
  scripts/grabar-selva.mjs http://localhost:3063/selva salida.mp4 movil` graba el recorrido con un
  Chrome sin ventana que sí dibuja WebGL; el guion sale solo de las portadas de la página.

### Añadir piezas

Las fotos entran con `scripts/ingest_camisas.py`, que parte las láminas de
`MATERIAL/Camisas/` en 6 fotos de modelo + 2 de prenda.

**La trampa del script: el mapa va por NÚMERO DE ARCHIVO.** Si alguien
reordena la carpeta y no toca la tabla, la ingesta le pone a cada pieza las
fotos de otra **sin dar ningún error**. Ya pasó con Fundadores el 16-oct.
Cuando Juan reorganice una carpeta, verificar pieza por pieza antes de correr.

Y correr siempre `--solo <slug>`: correr todo regenera las 24 y pisa los
recortes hechos a mano.

---

## 3. Las trampas, que es lo que de verdad ahorra tiempo

### La tienda cerrada (`src/proxy.ts`)

El candado es el proxy de Next 16 (lo que antes se llamaba middleware): sin la
cookie `bbn_acceso`, toda ruta (páginas, `/api/*`, sitemap, robots, `sw.js`)
responde con `PAGINA_CERRADA` (`src/lib/pagina-cerrada.ts`), HTML suelto con
estado 404, sin el layout de la tienda (que traería el WhatsApp flotante y la
música). Lo que esa página usa vive en `public/cerrado`.

- **La clave** está en `CREDENCIALES.local.md` y en Vercel como `ACCESO_CLAVE`;
  la cookie se firma con `ACCESO_SECRETO` (`src/lib/acceso.ts`). Sin alguna de
  las dos nadie entra (falla cerrado). Cambiar la clave = cambiar la variable
  en Vercel y volver a desplegar. Cambiar el secreto cierra todas las sesiones.
- La cookie dura 30 días por aparato; `/salir` cierra en ese aparato.
- `/brand`, `/video` y `/music` quedan FUERA del candado a propósito: el
  optimizador de imágenes de Next pide las fotos por dentro y sin la cookie, y
  con el candado encima la tienda abierta salía sin fotos.
- La página cerrada borra el service worker y su caché: si no, quien ya había
  visitado la tienda la seguiría viendo sin conexión.
- Para reabrirla al público: borrar `src/proxy.ts` (y, si se quiere,
  `/api/acceso`, `lib/acceso.ts`, `lib/pagina-cerrada.ts` y `public/cerrado`).

### Verificar SIEMPRE en producción, no en el servidor de desarrollo

Esto costó media tarde el 16-oct, **tres veces**, y siempre con el mismo
síntoma: "mi cambio no se aplica" cuando el cambio estaba perfecto.

1. **Next reutiliza la URL del CSS en desarrollo** (`...063c5fx._.css`) aunque
   el contenido cambie, así que el navegador sirve el suyo cacheado.
2. **El service worker** (`public/sw.js`) cachea el shell. En producción está
   bien —las páginas van network-first— pero en desarrollo confunde. Para
   descartarlo: desregistrarlo y borrar `caches` desde la consola.
3. **Un `next build` anterior deja un `.next`** que el servidor de desarrollo
   sirve como si fuera suyo.

Lo fiable: desplegar y mirar el sitio real, comprobando que
`x-vercel-cache` diga **MISS** (un HIT da un falso OK).

### Tailwind v4 falla EN SILENCIO, de dos formas

Las dos veces la clase estaba en el HTML y no hacía nada.

- **Una regla CSS fuera de toda capa le gana a todas las utilidades.** Había un
  `img { display: block }` suelto en `globals.css`, y por eso `hidden` y
  `sm:hidden` **nunca pudieron ocultar una imagen** en todo el sitio. Ahora está
  en `@layer base`. Si añades reglas de elemento al CSS global, mételas en una
  capa o romperás utilidades sin enterarte.
  **Pasó dos veces.** El 19-oct apareció la gemela: un `a { color: inherit }`
  suelto que anulaba todo color de enlace, y el "Elegir talla" de las cards
  salía crema sobre blanco, invisible, en celular. También está ya en
  `@layer base`.
- **Las utilidades `blur-*` no ponen `filter`**: ponen la variable `--tw-blur` y
  componen `filter` a partir de ella, y esa cadena no se deja pisar por una
  variante aunque la regla esté después y el selector coincida. Además `blur-0`
  es de la v3 y **no existe**. Para filtros, valor literal:
  `[filter:blur(12px)]` / `[filter:none]`.

### El prefetch de Next se baja rutas enteras que nadie abre

Next precarga todo `<Link>` que aparece en pantalla, y no sólo los datos:
también el JS de la ruta. El logo del menú enlaza a `/`, así que cada visita a
la tienda se bajaba el intro con framer-motion (188 KB). De los 870 KB de JS
que se midieron el 16-oct, 219 eran eso.

**Regla:** en la navegación general (menú, footer, migas), los enlaces a rutas
FUERA de la tienda van con `LinkPorIntencion`, que precarga solo con el mouse
encima, el foco o el dedo. Los de `/tienda` y las fichas van con `Link` normal:
es el camino de la compra. Un `Link` nuevo al home en el menú devuelve los
188 KB sin que nada avise.

**Y para medirlo, el panel del navegador de Claude no sirve.** Está oculto y no
corre frames: `IntersectionObserver` nunca dispara, no hay prefetch y la
tienda parece pesar 605 KB. Se mide con `scripts/medir-pagina.mjs`, que abre un
Chrome sin ventana, y contra producción o `next start`: en `next dev` no hay
prefetch.

### La imagen de compartir de cada ficha (`opengraph-image.tsx`)

Se arma sola desde `products.ts` y la foto de prenda de `/brand/products`; una
pieza nueva no pide nada. Fuentes en `assets/fonts` (TTF, ver su README). Dos
trampas de `next/og`, las dos SIN error:

- **Reconoce los WebP pero no los dibuja**: sale el hueco vacío. Todo pasa por
  `sharp` a JPEG antes de dibujar, y el resultado final también sale en JPEG
  (el PNG pesaba ~850 KB y WhatsApp se salta las vistas previas pesadas).
- **Una ruta de archivo armada con variables mete TODO `public` en la función**
  (música y videos incluidos). La carpeta va escrita literal y solo el nombre
  del archivo es variable: `join(raiz, "public/brand/products", basename(...))`.

Para mirarla: `/producto/<slug>/opengraph-image/ficha`. WhatsApp guarda la vista
previa de cada enlace mucho tiempo: un enlace que ya se pasó por un chat puede
seguir mostrando la imagen vieja.

### Dos sustos que no lo eran

- **El género no filtra nada.** Las 24 piezas son `unisex`, así que Hombre/Mujer
  nunca cambia la lista — sólo con qué modelo se enseña cada pieza. Si en móvil
  se muestra la prenda sola, esos botones parecen rotos; por eso con línea
  elegida la card de móvil enseña el modelo.
- **`getFeatured` descarta en silencio** el slug que no encuentra. El home
  estuvo un mes mostrando dos destacados en vez de tres porque `FEATURED_SLUGS`
  apuntaba a una básica renombrada.

---

## 4. Decisiones de producto que ya están tomadas

- **El home es una puerta, no una vitrina**: intro → Hombre/Mujer → Drop. Cero
  enlaces a producto. Se probó poner catálogo y Juan lo quitó el mismo día.
- **El pago se cierra por WhatsApp.** El precio se muestra; no hay pasarela.
- **Se estampa por pedido**, así que hoy no hay stock real que cargar.
- **La música es de M.A.D. Fellaz**, con permiso de palabra (falta por escrito).
  Arranca sola en el primer gesto **después** de que la página cargue, con el
  tema más liviano. No adelantarla: era el 73 % del peso de la página.
- **Las piezas con licencia de terceros se sacan o se renombran.** Ya salieron
  Guns & Roses, The Mills y Offline Pleasure. Y tres de Expedición no nombran
  su fuente a propósito: Our Lady Doom, Survival of the Fittest y Vuelo
  Nocturno.

---

## 5. Qué falta

Todo está en **[PENDIENTES.md](PENDIENTES.md)**, con la lista del 16-oct arriba.
En corto:

1. **Cuatro decisiones de Juan**: Vinland Saga (la única que sigue nombrando la
   obra), la fecha del próximo drop, si refrescamos las fotos de Fundadores, y
   la colaboración con M.A.D. Fellaz.
2. **El JS bajó de 870 a 572 KB** (19-oct): la precarga por intención (ver la
   trampa del prefetch) y Next 16.2.9 → 16.4.2. Lo que queda es casi todo de
   React y Next; lo nuestro es una parte chica.
3. Lo de siempre: dominio propio, analítica, imagen de compartir por pieza,
   páginas de envíos y cambios.
