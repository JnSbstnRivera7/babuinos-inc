# 📋 Pendientes — Babuinos Inc

Checklist accionable. Visión por fases en **[ROADMAP.md](ROADMAP.md)** · hallazgos medidos en
**[AUDITORIA-UX.md](AUDITORIA-UX.md)**.

Estado: **cerrada al público desde el 5-dic-2026** (Juan salió de Babuinos): el público ve un 404 y
Juan entra con la clave tocando el logo (ver HANDOFF §0 y "La tienda cerrada"). Lo de abajo queda
como historia: con la tienda cerrada ya no hay nada que vender ni decidir con los socios.

> **Continuar en otro chat:** credenciales (GitHub PAT, Vercel token, Supabase key, admin, WhatsApp)
> en **`CREDENCIALES.local.md`** (local, no se sube) y en `.env.local`. Para pushear ojo con la cuenta:
> el `git push` normal falla con 403 porque el `gh` de esta máquina está logueado con la cuenta de
> empresa — ver la nota de despliegue al final.

---

## 🔴 Tú tienes la pelota (nadie más puede hacerlo)

- [ ] **Pocillos (`/pocillos`, 29-oct): cuatro cosas por confirmar.** La página está hecha con lo
      que había en `MATERIAL/Pocillos`. (1) Los **seis colores y sus nombres** salen de las fotos
      (azul marino, azul cielo, amarillo, verde menta, verde bosque y negro); el spot muestra además
      rojo, vinotinto y azul rey: ¿también se consiguen? (2) El texto del **mágico** dice que "con
      agua caliente cambia de color y deja ver tu diseño": confirmar que es así. (3) Los **diseños de
      clientes** van sin nombres y por la idea; ¿los tres clientes están de acuerdo en que se
      muestren? (4) El del álbum dice "Hogwarts" y "Slytherin" en la imagen, marcas de terceros: la
      misma regla que sacó a Guns & Roses aplicaría si se quiere ir a la segura. **Precios:** no se
      muestran; si se quieren, van en `src/lib/pocillos.ts`.
- [ ] **STOCK REAL de las 24 piezas** — _(9-ago, Juan: por ahora **se estampa por pedido** sobre la
      camisa y el diseño elegido, así que **no hay stock real que cargar** — el tallaje provisional se
      queda tal cual. Retomar cuando haya inventario físico.)_ Cuando llegue ese momento, el único paso
      es **escribir los números** en `/admin` → Inventario (sin código ni SQL: la tabla
      `product_stock` está creada y probada, 6-ago). Casilla vacía = la talla no existe · `0` = agotada
      (tachada) · `n` = unidades, y el carrito no deja pedir más. Sin cargar, usa `TALLAS_STD` y el
      panel la marca "Sin cargar".
- [ ] ⚠️ **Ojo con el Supabase gratis: ya desapareció una vez.** El 6-ago el proyecto
      `cmfcgbqpvguihazmrlgs` daba NXDOMAIN y desde Vercel las lecturas fallaban con
      `TypeError: fetch failed`; Juan lo reactivó el mismo día y los datos estaban intactos. Los
      proyectos gratuitos se pausan por inactividad, y mientras está caído **los pedidos y los
      correos del Club no se guardan** (la venta no se cae: el insert es best-effort y el enlace de
      WhatsApp sale igual). Si vuelve a pasar: reactivar, y si hubiera que crear uno nuevo, correr
      [`supabase/schema.sql`](supabase/schema.sql) y actualizar `NEXT_PUBLIC_SUPABASE_URL` +
      `SUPABASE_SERVICE_ROLE_KEY` en **dos lados**: `.env.local` y las env vars de producción en
      Vercel.
- [ ] **Medir el inventario** para la guía de tallas. `SIZE_GUIDE` en `ProductDetail.tsx` usa
      **medidas de referencia de oversize de mercado**, no las de estas prendas. El modal lo dice
      ("referencia, ±2 cm") y ofrece WhatsApp para la exacta.
- [ ] **Contenido para Envíos / Cambios / FAQ** — necesito tus tiempos y condiciones reales para
      escribir esas páginas.
- [ ] **Guardar por escrito la autorización de M.A.D. Fellaz.** La música ya es legítima (son amigos
      y dieron permiso), pero hoy eso vive solo de palabra. Un mensaje suyo diciendo que autorizan a
      Babuinos Inc a usar esos cuatro temas en el sitio, guardado, vale mucho si algún día alguien
      pregunta. Ideal: que diga qué temas, para qué uso y desde cuándo.
- [ ] ⚖️ **Datos legales para `/privacidad`.** `src/lib/privacidad.ts` tiene campos `PENDIENTE`:
      razón social, NIT y un correo de atención de solicitudes. **Revisar la política con un abogado**
      antes de operar en serio — hoy está inspirada en la Ley 1581/2012 pero no validada.
- [ ] **Columna `privacy_accepted` en la tabla `orders`.** Hoy el consentimiento se guarda dentro de
      la nota y en el mensaje de WhatsApp. Para tenerlo como booleano aparte, agregar la columna y
      luego descomentar el campo en `api/checkout/route.ts` (si se mete sin crearla, PostgREST rompe
      TODO insert de pedidos en silencio).
- [ ] **Rotar credenciales** compartidas en desarrollo (GitHub PAT `ghp_…`, token Vercel `vcp_…`,
      service key de Supabase) y **cambiar `ADMIN_PASSWORD`** (env var en Vercel).
- [ ] **Lámina de modelos de Eternal Beauty** (`13.5.png`): la actual muestra el frente viejo
      ('Do You Want Something'), así que la ficha enseña dos frentes distintos. Con la lámina nueva:
      `py scripts/ingest_camisas.py --solo eternal-beauty --parte grilla`.

- [ ] **Premio del juego** — _(8-sep, Juan: por ahora **sin premio**, solo mensaje de victoria.)_
      Cuando quiera prenderlo, son dos datos: el **código de descuento** y **cuántas camisas**
      hay que juntar para revelarlo (hoy `PREMIO.camisas = 16`, la colección completa). Se
      cambian en `src/game/config.ts` **del repo del juego** y se pone `activo: true`. El plan
      era que el código se cobre por WhatsApp, así que conviene que sea uno de un solo uso.
- [ ] **Probar el juego en celular real** — los controles táctiles están hechos y verificados en
      emulación (812x375 y 844x390), pero nunca los ha tocado un dedo de verdad. Lo que interesa:
      si las flechas con arrastre hacia abajo se sienten bien y si los botones le quedan del
      tamaño correcto para el pulgar. _(23-sep: **y ahora instalarlo**. El juego ya es PWA; falta
      ver en un teléfono el diálogo de instalar de Android y el "Añadir a inicio" de iOS, y que
      abra en modo avión.)_

- [ ] **El juego quedó con la colección vieja** _(visto el 19-oct)_: sigue con las 16 camisas del
      22-sep. No tiene ninguna de las 8 de **Expedición** ni la Hueso Neblina, y todavía incluye
      **Green Afro Tiki, que ya no está en la tienda**. El juego reparte 4 barrios × 4 = 16 y la
      tienda ya tiene 24, así que hay que **decidir cuáles 16 van** (o sumar puntos de recogida,
      validándolos con `npm run revisar`). Ojo: `npm run camisas` en el repo del juego mete
      TODAS las piezas menos las de `EXCLUIR` (en `tools/extraer_camisas.py`): hoy serían 23
      en un juego con lugar para 16, y la colección quedaría imposible de completar. No
      correrlo sin decidir antes cuáles 8 salen.

## 🟡 Para retomar — 19-oct

**Todo lo hecho está EN VIVO** en https://babuinos-inc.vercel.app (el último commit
desplegado lo dice `git log`), verificado en producción (no en local: ver la trampa del
final).

### Decisiones tuyas, nada que programar hasta que respondas

- [ ] **Vinland Saga.** Es la única de las cuatro con licencia de terceros que sigue
      nombrando la obra, y no se puede disimular: la prenda lleva el título impreso al
      pecho y a toda la espalda, así que cambiarle el nombre en la tienda no descarta
      nada, sólo lo esconde del catálogo. Las otras tres ya son **Our Lady Doom**,
      **Survival of the Fittest** (frase de uso común) y **Vuelo Nocturno**. También cuelga
      en `/selva`, que lee el mismo catálogo: si se retira de la tienda, desaparece de las dos.
- [ ] **La fecha del próximo drop** está en `2026-11-15` (`DropCountdown.tsx`). Dijiste
      "15 de octubre" pero esa fecha ya había pasado, así que asumí noviembre.
- [ ] **¿Refrescamos las fotos de Fundadores?** Las láminas nuevas de esa carpeta son
      las MISMAS prendas re-fotografiadas con otro encuadre (8 de 10 cambiaron;
      rottweiler y babuinos-lila son idénticas). No las ingesté: el cambio es de escala,
      no de diseño, y re-correrlas pisaría los recortes hechos a mano. Si las quieres:
      `py scripts/ingest_camisas.py --solo <slug>`.
- [ ] **La colaboración con M.A.D. Fellaz** (`MATERIAL/.../Coleccion Expedicion/MAD FELLAS`)
      sigue SIN ingestar, como pediste.

### Lo siguiente en UI/UX, ya medido en producción

El peso de la tienda el 16-oct: **1.448 KB en 69 peticiones**, con el JS en 870 KB.

- [x] **El JS de la tienda: 870 → 572 KB en celular (−34 %) y 920 → 572 en escritorio
      (−38 %)** _(19-oct, en vivo)_, en dos pasos. El primero, 870 → 651: de los 870,
      **219 no eran de la tienda**, eran prefetch. Next precarga toda ruta enlazada que
      aparece en pantalla, y el logo del menú enlaza al home,
      así que cada visita se bajaba el intro entero (framer-motion + lenis, 188 KB) más
      favoritos (31 KB); en escritorio, también Nosotros y Club. Ahora esos enlaces precargan
      **por intención** (mouse encima, foco o dedo que empieza a tocar) con
      `components/ui/LinkPorIntencion.tsx`. Las fichas de producto siguen precargándose
      como siempre: es el camino de la compra. El segundo, 651 → 572: **Next 16.2.9 →
      16.4.2**, sin tocar código; deja de colarse al navegador código de servidor del
      router. La ficha de producto, en total: 851 → 553 KB.
- [x] **La píldora de "Instalar app" tapaba el carrito** _(19-oct)_. Iba fija arriba al
      centro, por encima del menú: en un celular de 375 px el corazón de favoritos y el botón
      del carrito quedaban debajo, y en escritorio Nosotros y Club. Le salía a todo
      Android/Chrome y a todo iPhone que no la hubiera cerrado en 14 días. Ahora va abajo,
      encima de la música y WhatsApp, y en una sola línea (salía en tres por un `left: 50%`).
- [x] **Next 16.4.2 también cierra un aviso CRÍTICO de seguridad** que `npm audit` marcaba
      en la 16.2.9 y que solo se corrige desde la 16.3.
- [x] **El archivo (Fundadores) estaba escondido** _(19-oct, lo notó un amigo de Juan)_: era
      una píldora delgada al final de la página, después de 14 camisas, y en escritorio casi
      no se veía. Ahora es una **cinta**: una tarjeta del ancho de la rejilla con el nombre,
      las piezas y las espaldas de cinco de ellas, apagadas como cinta vieja; toda la
      tarjeta abre el archivo con el rebobinado de siempre. Arriba, junto a "La manada", un
      atajo **"◀◀ Archivo 10"** baja hasta ella y la abre, y `/tienda#archivo` llega con
      ella abierta (sirve para pasarla por WhatsApp).
- [x] **"Elegir talla" era invisible en celular** _(19-oct)_: crema sobre blanco en las 24
      cards, por un `a { color: inherit }` suelto en `globals.css` que anulaba todo color de
      enlace (ver la trampa de Tailwind en HANDOFF). De paso, los enlaces del menú y del
      footer recuperan el tono y el hover que tenían escritos.
- **Lo que queda del JS ya casi no es nuestro** (nada que hacer, para no volver a buscar):
  es React y el router de Next, que van en cualquier página. Lo propio es una parte chica
  (el catálogo pesa 20 KB).
- [x] **`npm audit`: 0 avisos en las dependencias de producción** _(19-oct)_, con
      `npm audit fix` (source-map-js y baseline-browser-mapping, más subidas menores de
      Tailwind 4.3.3 y postcss). Quedan 5 en la cadena de ESLint, que es solo de desarrollo y
      pide `--force` rompiendo versiones: no llegan al sitio.
- [x] **El último punto de toque bajo el mínimo** _(19-oct)_: el enlace del nombre de la card
      medía 41 px de alto; ahora tiene `min-h-11` (44).
- [x] **Dos reglas sueltas más del CSS global** _(19-oct)_: `button { cursor: pointer }` le
      ganaba a `cursor-not-allowed` y `cursor-zoom-in` (ahora en `@layer base`), y
      `:focus-visible` traía un `border-radius: 4px` que cuadraba las píldoras al enfocarlas
      con teclado (quitado). `:focus-visible` sigue suelta a propósito: es la red de
      seguridad del foco y ningún `focus:outline-none` debe poder apagarla.
- [ ] Lo que YA está bien y no hay que tocar: 0 imágenes sin `alt`, jerarquía de títulos
      sin saltos (H1→H2→H3), sin desbordes horizontales, y las 56 imágenes de las cards
      cargan en diferido.

### La trampa que costó media tarde, para no repetirla

**Verificar SIEMPRE en producción, no en el servidor de desarrollo.** En desarrollo Next
reutiliza la misma URL para el CSS (`...063c5fx._.css`) aunque el contenido cambie, así
que el navegador sirve el suyo cacheado y uno ve el sitio viejo con el código nuevo
delante. A eso se le suma el service worker, que también cachea. Pasó tres veces:
parecía que los cambios no se aplicaban y estaban perfectos.

Y dos de Tailwind v4, las dos fallando **en silencio** (la clase está en el HTML y no
hace nada): una regla CSS **sin `@layer`** le gana a todas las utilidades —un
`img { display: block }` suelto impedía que `hidden` ocultara cualquier imagen—, y las
utilidades `blur-*` componen `filter` por variable y no se dejan pisar por variantes
(además `blur-0` ni existe en la v4). Para filtros, valor literal:
`[filter:blur(12px)]`.

---

## 🟡 De la Colección Expedición (16-oct)

- [ ] **Licencias.** Cuatro de las ocho citan obra ajena. Tres ya NO la nombran en ningún sitio
      —ni título, ni URL, ni nombre de archivo— para descartar el problema mientras tanto:
      **Our Lady Doom**, **Survival of the Fittest** (frase de uso común, no marca) y **Vuelo
      Nocturno**. Queda **Vinland Saga**, que sí se llama como la obra porque la prenda lo lleva
      impreso al pecho. Es la misma razón por la que salieron Guns & Roses, The Mills y Offline
      Pleasure: **decisión tuya**, aquí sólo queda anotado para que no sea un descuido.
- [ ] **La colaboración con M.A.D. Fellaz**: la carpeta `MATERIAL/Camisas/Coleccion Expedicion/MAD
      FELLAS` quedó SIN ingestar, como pediste.
- [ ] **¿Refrescamos las fotos de Fundadores?** Las láminas nuevas de esa carpeta son las MISMAS
      prendas re-fotografiadas con otro encuadre (8 de 10 cambiaron; rottweiler y babuinos-lila son
      idénticas). No las ingesté: el cambio es de escala, no de diseño, y re-correrlas pisaría los
      recortes hechos a mano. Si las quieres, es `py scripts/ingest_camisas.py --solo <slug>`.
- [ ] **Fecha del próximo drop**: está en `2026-11-15`. Dijiste "15 de octubre" pero esa fecha ya
      había pasado, así que asumí noviembre. Es un renglón en `DropCountdown.tsx`.

## 🔵 Siguientes builds (necesitan decisión o backend)

- [ ] **Dominio propio** (p. ej. babuinos.co): hoy la tienda vive en `babuinos-inc.vercel.app`. Es
      barato, se conecta en Vercel en diez minutos y cambia por completo cómo se ve el enlace cuando
      lo pasas por WhatsApp. También es requisito para el correo del Club.
- [ ] **Saber cuánta gente entra.** No hay analítica: no sabemos visitas, ni qué pieza se mira más,
      ni de dónde llega la gente. Vercel Analytics es un interruptor; Plausible o Umami si prefieres
      algo independiente.
- [x] **Imagen de compartir POR PIEZA** _(19-oct)_: cada ficha compartida por WhatsApp, Instagram
      o X muestra su camisa (la espalda en las estampadas, el frente en las básicas), con el nombre,
      la colección y el precio sobre la selva de cemento. También cambian el título, la descripción
      (con el precio adelante) y el enlace, que antes eran los de la marca y apuntaban al home.
      `src/app/producto/[slug]/opengraph-image.tsx`; JPEG de ~75 KB. Una pieza nueva no pide nada:
      la imagen sale sola de `products.ts` y sus fotos.
- [ ] **Páginas de Envíos / Cambios / FAQ.** Se sacaron del footer para no prometer en falso; cuando
      me des tiempos y condiciones reales las escribo y vuelven a enlazarse.
- [ ] **Sacos / Medias / Accesorios**: lanzarlas o sacarlas del menú (3 de 4 categorías del nav están
      vacías con badge "Pronto").
- [ ] **Catálogo desde Supabase** (CMS) — el **stock ya salió del código** (tabla `product_stock`
      editable en `/admin`); faltaría lo demás: nombres, copy, fotos y precios.
- [ ] **Pasarela de pago** (Wompi / Bold / Mercado Pago) — hoy el precio ya se muestra y el pago se
      cierra por WhatsApp.
- [ ] **Reseñas / estrellas** con reseñas reales o captura por WhatsApp tras la compra.
- [ ] **Analítica "lo más visto"** (vistas en Supabase + vista en `/admin`).
- [ ] **Email del Club** a un proveedor + dominio propio.

---

## ✅ Cerrado

- [x] **`/selva`, easter egg en vivo** (3-nov): toda la ropa colgada en la selva de cemento, en 3D
      y por secciones. Juan decidió que no la enlace nada: solo se llega escribiendo `/selva`. Está
      fuera del sitemap y lleva noindex; no va en robots.txt, que lo lee cualquiera. Detalle en
      HANDOFF §2 y videos del recorrido en `MATERIAL/SELVA`.
- [x] **Easter egg jugable, con entrada desde la tienda** (4-sep al 8-sep):
      **Babuinos The Video Game** en repo y deploy propios
      (https://babuinos-the-video-game.vercel.app), con el icono del babuino en pixel
      en el nav para entrar. Cuatro barrios, las 16 camisas de la tienda como coleccionables,
      villanos, intro de neón con el letrero de Juan, controles táctiles y arte en WebP
      (15 MB → 4.7 MB). Detalle que importa acá: **si se agrega o retira una pieza del catálogo**,
      hay que correr `npm run camisas` en el repo del juego o la colección queda desalineada.
- [x] **Vuelve la música, ahora con permiso** (10-ago): cuatro temas de **M.A.D. Fellaz** —amigos de
      la casa que autorizaron su uso— y el reproductor de vuelta, acreditado en pantalla como
      **"Babuinos Ft M.A.D. Fellaz"**: Tabogo Zoo, Crimentales, No Diggedy y 23 Celcius (con Achepe).
      Vienen a 105-137 kb/s, así que se copiaron sin recomprimir; 11 MB en total contra los 27 MB de
      antes. Service worker a **v14**.
- [x] **Fuera la música y el reproductor** (10-ago, decisión de Juan mientras consigue temas sin
      derechos): borrados los **9 MP3 (27 MB)** de `public/music/` y el componente `MusicPlayer`, y
      desmontado del layout. Igual que con las piezas retiradas, no basta con esconderlo: los
      archivos ya no se sirven. Service worker a **v13** para que los celulares que hubieran cacheado
      un MP3 lo suelten. Vuelve con música con licencia (está en el historial de git).
- [x] **Fuera Offline Pleasure** (9-ago, licencia del estudio MTLS.CORP): se borró la ficha de
      `products.ts` **y sus fotos** (`models/offline-pleasure/` + las dos de prenda sola), salió del
      mapa del script de ingesta, `/producto/offline-pleasure` redirige a `/tienda` (308) y el carrito
      guardado se descarta (`persist` v4). **Quedan 16 piezas.** _(Ojo: Juan creía que ya se había
      quitado con Guns & Roses y The Mills, pero seguía publicada.)_
- [x] **Decisiones de Juan (9-ago):** el próximo Drop se queda **"Expedición"**; la altura del copy va
      en **metros** (2.600 m = altura de Bogotá); el frente del **Doberman sí dice "SOMOS GRANDES"** (ya
      estaba así en la descripción). El **stock** se difiere a propósito: por ahora se estampa por
      pedido, no hay inventario físico que cargar (ver el ítem arriba).
- [x] **Links reales de Instagram y Facebook** (9-ago): Juan pasó las cuentas oficiales. Ahora en
      `SocialButtons.tsx` (Navbar, Footer, "Muy pronto") apuntan a
      `instagram.com/babuinos_inc_streetwear` y al perfil de Facebook `.../61593279293595/`; se
      quitaron los placeholders `babuinos.inc`.
- [x] **Fuera Guns & Roses Red y The Mills** (7-ago, decisión de Juan por las licencias de las
      bandas): se borraron las fichas **y sus fotos del sitio**, salieron del mapa de ingesta, sus
      URLs redirigen a `/tienda` y el carrito guardado se descarta (`persist` v3). Quedan 17 piezas.
- [x] **"Rootwailer" → "Rottweiler"** (6-ago): el nombre estaba mal escrito. Se corrigió el nombre,
      el slug, el id y los 8 archivos de fotos; la URL vieja `/producto/rootwailer` redirige
      permanente (308) a la nueva para no romper enlaces ya compartidos.
- [x] **Pieza 19 "Doberman Sangre"** (6-ago): lavada a la piedra, doberman de facetas con ojos rojos
      a la espalda bajo BABUINOS en death metal; nuevo color de filtro **Negro lavado**.
- [x] **framer-motion fuera del marco de la página** (6-ago): la librería venía en TODAS las páginas
      por el Navbar y solo se le pedían fades y slides. Ahora eso es CSS (`usePresence` +
      `data-abierto`) y la librería queda únicamente en la intro del home.
- [x] **Mochila en dos pasos** (6-ago): el formulario de datos sumaba 596 px en el footer fijo y en
      un teléfono de 667 no dejaba ver las camisas. Ahora paso 1 = solo prendas (329 px de lista,
      antes ~0), paso 2 = los datos cuando ya se decidió comprar. Stepper de cantidad legible
      (glifo de 14 → 18 px, trazo 1.75 → 2.75), talla y género como etiquetas.
- [x] **Inventario editable en `/admin`** (6-ago): el tallaje salió del código a la tabla
      `product_stock`; la tienda, las fichas y favoritos lo leen en el servidor y se revalidan al
      guardar. Ver [README](README.md#-inventario-tallaje-real-sin-desplegar).
- [x] **Hidratación del nav** (6-ago): los contadores de mochila y favoritos salen de localStorage y
      rompían la hidratación de todo el nav en cada carga de quien ya tenía prendas guardadas.
- [x] **Catálogo completo** (4-ago): 15 piezas — 5 Básicas + 10 Colección Fundadores, con 90 fotos de
      modelo y 30 de prenda sola procesadas desde `MATERIAL/Camisas`. Las 5 piezas viejas salieron.
- [x] **Básicas vs Estampadas** con el filtro visible en la barra y conteos, más filtro de Color.
- [x] **Precios y promos** (5-ago): básicas $50k, estampadas $75k; combos 3x140 y 2x140 automáticos
      en el carrito; género + precios + total en el mensaje de WhatsApp.
- [x] **Responsive**: 3 cortes distintos arreglados; verificado sin desbordes en 320 / 375 / 414 px.
- [x] **Velocidad móvil**: home de 3.8 MB → 1.19 MB.
- [x] **Bugs de ficha**: corazón simétrico, género que sigue la línea de entrada, galería con flechas
      y deslizar con el dedo.
- [x] **Copy de Tábogo** en una sola fuente (`src/lib/brand.ts`).
- [x] **Wallpaper nuevo** + 10 temas de música.
- [x] **Pipeline de fotos** guardado en el repo (`scripts/`).
- [x] **Ajustes de uso real** (4-ago): música a un toque en celular, un solo camino de compra (todo
      por la mochila, sin WhatsApp directo desde la ficha), Básicas/Estampadas en pestañas de una
      sola fila, home sin vitrina y Drop al 4-sep.
- [x] **Consentimiento de datos** (Ley 1581): página `/privacidad` con el wallpaper de la marca +
      check obligatorio en el checkout, con la autorización guardada como prueba.
- [x] **Música alineada a la carpeta de Juan**: quedan los 8 temas de `MATERIAL/Babuinos music`
      (se quitaron House of Pain y Six Days, que no estaban).
- [x] **Pieza 16 "Guardián Navy"** (5-ago): azul marino, ángel guardián a la espalda; nuevo color de
      filtro Azul + tema nuevo (Eminem — Ass Like That, 9 en total).
- [x] **Pieza 17 "Green Afro Tiki"** (5-ago): celeste con tiki verde; nuevo color de filtro Celeste.
      Además Guns & Roses ahora muestra la prenda sola por corte (oversize hombre / crop mujer).
- [x] **Pieza 18 "Eternal Beauty"** (5-ago): negra, querubín a la espalda. Y música al primer gesto en
      cualquier parte, también en celular (a pedido de Juan).
- [x] **Auditoría de UI/UX aplicada** (4-ago) — ver [AUDITORIA-UX.md](AUDITORIA-UX.md):
      footer sin enlaces muertos (12 → 0), tope de stock en el carrito, contraste AA (5 fallas → 0),
      áreas de toque (146 bajo 44 px → 0),
      `sitemap.xml` + `robots.txt` + `schema.org/Product` + 404 propia, `<h1>` en el home y
      jerarquía de `/tienda`, `:focus-visible` global, `aria-live` en el toast, `<label>` en los
      formularios, y borrados los 5 componentes muertos.

---

## ⚙️ Notas técnicas

- **Desplegar:** push a `main` auto-despliega en Vercel. ⚠️ El `git push` normal **falla con 403**: el
  `gh` CLI de esta máquina está autenticado con la cuenta de **empresa** (`JnSbstnRivera`, sin el 7).
  Hay que usar el PAT personal como header Basic:
  ```bash
  PAT=$(grep -oE "(ghp_|github_pat_)[A-Za-z0-9_]+" CREDENCIALES.local.md | head -1)
  B64=$(printf 'JnSbstnRivera7:%s' "$PAT" | base64 -w0)
  git -c http.extraHeader="Authorization: Basic $B64" push origin main
  ```
  Meter el token en la URL (`https://user:pat@github.com/…`) falla con "Could not resolve host".
  Después, verificar que el deploy corresponda al commit (no basta con que diga READY):
  `GET https://api.vercel.com/v6/deployments?projectId=babuinos-inc&teamId=…&limit=1` → comparar
  `meta.githubCommitSha`.
- **PWA/caché:** service worker `babuinos-v16` (`public/sw.js`, network-first). Al desplegar, en el celular **cerrar y
  reabrir** la app para bajar la versión nueva.
- **Preview headless:** el home cuelga el navegador de pruebas por las animaciones perpetuas;
  verificar por navegación/DOM, no por screenshot.
- **Fotos:** ver [README](README.md#-fotos-de-modelo). Las láminas se clasifican **por proporción, no
  por nombre** (~1.25 = grilla de modelos 3×2, ~1.78 = prenda sola) y el lado frente/espalda va en la
  tabla `ESPALDA_IZQ` de `scripts/ingest_camisas.py` porque no se puede deducir.

_Última actualización: 2026-10-19._
