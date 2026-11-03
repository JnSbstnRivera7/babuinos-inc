"""Prepara las camisetas de /selva (el tendedero en la selva de cemento).

Recorta cada foto de prenda con transparencia y la alinea por el cuello en un
lienzo cuadrado comun, para que todas cuelguen del tendedero a la misma altura.

Lee     public/brand/products/<slug>-frente|espalda.webp
Escribe public/brand/drop/<slug>-<lado>.webp     1024 px, la que flota frente a la camara
        public/brand/drop/<slug>-<lado>-m.webp   512 px, colgada (computador)
        public/brand/drop/<slug>-<lado>-s.webp   256 px, colgada (celular)
        src/lib/drop-telas.json                  color de la tela y donde van las pinzas

Uso:  py -I scripts/preparar_drop.py              (todas las que tienen fotos)
      py -I scripts/preparar_drop.py hanya-mask   (una)

El recorte sigue el metodo del visor 3D (BABUINOS-3D/tools/preparar.py): relleno
desde el borde con tolerancia baja, solo la pieza del centro, sin huecos, y en las
prendas oscuras se quita el halo claro de la sombra y el contorno gris que traen
algunos mockups. Las mismas excepciones:
las basicas claras usan la silueta de la Tinta Explorador y California Rasta Kid
se recorta por brillo. Vinland Saga, gris lavado sobre gris, se recorta por textura.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[1]
SRC = RAIZ / "public" / "brand" / "products"
OUT = RAIZ / "public" / "brand" / "drop"
TELAS = RAIZ / "src" / "lib" / "drop-telas.json"

LADOS = ("frente", "espalda")
S = 1024            # lienzo comun
MARGEN = 28         # aire alrededor de la camisa en el lienzo
TOL = 9             # tolerancia del relleno del fondo
TOL_PIEZA = {"rottweiler": 3, "base-papiro": 5, "base-hueso-neblina": 5}
# Telas claras que se confunden con el fondo: misma plantilla de mockup que la
# Tinta Explorador (negra, recorta limpio), asi que se usa su silueta.
PLANTILLA = "base-tinta-explorador"
USA_PLANTILLA = {"base-papiro", "base-hueso-neblina", "base-arena-paramo"}
# Tela oscura sobre fondo crema manchado: se recorta por brillo.
POR_BRILLO = {"california-rasta-kid"}
# Gris lavado sobre gris claro, con el arte hasta la orilla: el color no alcanza a
# separarlos, pero el fondo es liso y la tela tiene grano. Se recorta por textura.
POR_TEXTURA = {"vinland-saga"}
PINZAS_X = (0.30, 0.70)   # donde van las pinzas, en fraccion del ancho del lienzo
TAMANOS = (("", S), ("-m", S // 2), ("-s", S // 4))


def todas():
    """Las piezas que tienen las dos fotos de prenda."""
    return sorted(
        p.name[: -len("-frente.webp")]
        for p in SRC.glob("*-frente.webp")
        if (SRC / p.name.replace("-frente.webp", "-espalda.webp")).exists()
    )


def mascara_fondo(im, tol, claro=True):
    w, h = im.size
    marca = im.copy()
    semillas = [(x, y) for x in range(0, w, 40) for y in (2, h - 3)] + \
               [(x, y) for y in range(0, h, 40) for x in (2, w - 3)]
    for s in semillas:
        if marca.getpixel(s) != (255, 0, 255):
            ImageDraw.floodfill(marca, s, (255, 0, 255), thresh=tol)
    a = np.asarray(marca)
    fondo = (a[..., 0] == 255) & (a[..., 1] == 0) & (a[..., 2] == 255)
    # Algunas fotos traen parches mas blancos que el gris del fondo pegados al
    # cuello o a una manga. Lo muy claro y sin color que toca el fondo, es fondo.
    # La tela crema tiene color (sat > 18) y los estampados blancos quedan
    # encerrados por la tela, asi que no se tocan.
    if claro:
        o = np.asarray(im, dtype=np.int16)
        muy_claro = (o.mean(-1) > 228) & ((o.max(-1) - o.min(-1)) < 18)
        _, lab = cv2.connectedComponents((fondo | muy_claro).astype(np.uint8))
        del_borde = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        fondo = np.isin(lab, list(del_borde))
    m = np.where(fondo, 0, 255).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    # solo la pieza que toca el centro
    _, lab = cv2.connectedComponents((m > 0).astype(np.uint8))
    centro = lab[h // 2, w // 2]
    if centro:
        m = np.where(lab == centro, 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    return rellenar_huecos(m)


def mascara_brillo(im, umbral=120):
    m = np.where(np.asarray(im.convert("L")) < umbral, 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    h, w = m.shape
    # arrancar en tela oscura (el centro puede caer sobre el estampado claro)
    y = next(y for y in range(h // 2, h) if m[y, w // 2] == 255)
    _, lab = cv2.connectedComponents((m > 0).astype(np.uint8))
    m = np.where(lab == lab[y, w // 2], 255, 0).astype(np.uint8)
    return cv2.erode(rellenar_huecos(m), np.ones((3, 3), np.uint8), iterations=1)


def mascara_textura(im, umbral_std=3.0, umbral_dist=22):
    g = np.asarray(im.convert("L")).astype(np.float32)
    media = cv2.blur(g, (9, 9))
    std = np.sqrt(np.maximum(cv2.blur(g * g, (9, 9)) - media * media, 0))
    o = np.asarray(im).astype(np.int16)
    fondo = np.median(np.concatenate([o[:4].reshape(-1, 3), o[-4:].reshape(-1, 3)]), axis=0)
    dist = np.sqrt(((o - fondo) ** 2).sum(-1))
    m = (((std > umbral_std) | (dist > umbral_dist)) * 255).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    h, w = m.shape
    _, lab = cv2.connectedComponents((m > 0).astype(np.uint8))
    m = np.where(lab == lab[h // 2, w // 2], 255, 0).astype(np.uint8)
    return cv2.erode(rellenar_huecos(m), np.ones((3, 3), np.uint8), iterations=3)


def rellenar_huecos(m):
    vacio = (m == 0).astype(np.uint8)
    _, lab = cv2.connectedComponents(vacio)
    del_borde = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    hueco = (vacio == 1) & ~np.isin(lab, list(del_borde))
    m = m.copy()
    m[hueco] = 255
    return m


def quitar_halo(im, m, banda=15, dist_max=60):
    """En prendas oscuras saca del borde los pixeles con color de fondo (la sombra clara)."""
    a = np.asarray(im, dtype=np.int16)
    dentro = m > 128
    if a[dentro].mean() > 140:      # prenda clara: el halo no se nota y comeria tela
        return m
    borde = np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3)])
    fondo = np.median(borde, axis=0)
    parecido = np.sqrt(((a - fondo) ** 2).sum(-1)) < dist_max
    interior = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=banda) > 128
    nuevo = dentro & ~(parecido & ~interior)
    out = (nuevo * 255).astype(np.uint8)
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return out


def quitar_filo_blanco(im, m, banda=5):
    """Lineas blancas de 2-4 px en el ruedo o la manga, que vienen de la foto."""
    o = np.asarray(im, dtype=np.int16)
    blanco = (o.mean(-1) > 225) & ((o.max(-1) - o.min(-1)) < 20)
    filo = (m > 128) & ~(cv2.erode(m, np.ones((3, 3), np.uint8), iterations=banda) > 128)
    out = m.copy()
    out[filo & blanco] = 0
    return cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def quitar_filo_claro(im, m, margen=70, alcance=40):
    """El contorno o la sombra gris clara que algunos mockups dejan pegada al ruedo
    y a las mangas (Eternal Beauty, Wear Your Attitude, Free Palestine...): no es
    blanca, asi que no la saca quitar_filo_blanco, y llega a tener 20 px, mas de lo
    que alcanza quitar_halo. En una prenda oscura, lo mucho mas claro que la tela y
    casi sin color que se toca con el contorno no es tela. Un estampado claro queda
    a salvo mientras haya tela oscura entre el y la orilla."""
    o = np.asarray(im, dtype=np.int16)
    lum = np.asarray(im.convert("L"), dtype=np.int16)
    dentro = m > 128
    tela = np.median(lum[cv2.erode(m, np.ones((3, 3), np.uint8), iterations=20) > 128])
    dist = cv2.distanceTransform(dentro.astype(np.uint8), cv2.DIST_L2, 3)
    claro = dentro & (lum > tela + margen) & ((o.max(-1) - o.min(-1)) < 40) & (dist < alcance)
    _, lab = cv2.connectedComponents(claro.astype(np.uint8))
    pegado = set(np.unique(lab[claro & (dist <= 2)])) - {0}
    out = m.copy()
    out[np.isin(lab, list(pegado))] = 0
    return cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def devolver_cuello(m0, m, ancho=0.2, alto=0.16):
    """La etiqueta BABUINOS del cuello es blanca y queda a menos de 15 px del
    escote, asi que quitar_halo, quitar_filo_blanco y quitar_filo_claro la
    confunden con fondo. En el centro de arriba de la prenda se devuelve lo que
    esos pasos quitaron, salvo lo que toca la orilla: eso si era fondo."""
    ys, xs = np.nonzero(m0 > 128)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    yy, xx = np.mgrid[0:m0.shape[0], 0:m0.shape[1]]
    caja = (yy < y0 + alto * (y1 - y0)) & (np.abs(xx - (x0 + x1) / 2) < ancho * (x1 - x0))
    quitado = caja & (m0 > 128) & (m <= 128)
    orilla = (m0 > 128) & ~(cv2.erode(m0, np.ones((3, 3), np.uint8), iterations=2) > 128)
    _, lab = cv2.connectedComponents(quitado.astype(np.uint8))
    tocan = set(np.unique(lab[quitado & orilla])) - {0}
    out = m.copy()
    out[quitado & ~np.isin(lab, list(tocan))] = 255
    return out


def mascara(slug, lado, im):
    if slug in POR_BRILLO:
        return mascara_brillo(im)
    if slug in POR_TEXTURA:
        return mascara_textura(im)
    if slug in USA_PLANTILLA:
        # La silueta de la negra; aqui no se limpia lo blanco, que es la tela.
        base = Image.open(SRC / f"{PLANTILLA}-{lado}.webp").convert("RGB")
        m = quitar_halo(base, mascara_fondo(base, TOL))
        return cv2.erode(m, np.ones((3, 3), np.uint8), iterations=2)
    tol = TOL_PIEZA.get(slug, TOL)
    simple = mascara_fondo(im, tol, claro=False)
    if np.asarray(im.convert("L"))[simple > 128].mean() > 140:
        # Prenda clara o media (Rottweiler es blanca; Vinland Saga, gris con el arte
        # hasta la orilla): lo muy claro puede ser tela o estampado. Solo el relleno
        # fino, como en el visor. Los parches blancos solo estorbaban en las oscuras.
        return cv2.erode(simple, np.ones((3, 3), np.uint8), iterations=2)
    m0 = mascara_fondo(im, tol)
    m = quitar_halo(im, m0)
    m = quitar_filo_blanco(im, m)
    m = quitar_filo_claro(im, m)
    m = devolver_cuello(m0, m)
    return cv2.erode(m, np.ones((3, 3), np.uint8), iterations=2)   # el ultimo filo de sombra


def color_tela(im, m):
    """Mediana de la tela, lejos del borde (que trae sombra)."""
    a = np.asarray(im)
    adentro = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=20) > 128
    r, g, b = (int(np.median(a[..., i][adentro])) for i in range(3))
    return r, g, b


def encuadrar(im, m, tela):
    """Lleva la camisa al lienzo comun: mismo ancho maximo, el cuello arriba."""
    ys, xs = np.nonzero(m > 128)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    escala = min((S - 2 * MARGEN) / (x1 - x0), (S - 2 * MARGEN) / (y1 - y0))
    w, h = round((x1 - x0) * escala), round((y1 - y0) * escala)
    rgb = im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)
    alfa = Image.fromarray(m).crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)
    # el borde suave: un pixel de transicion
    alfa = Image.fromarray(cv2.GaussianBlur(np.asarray(alfa), (3, 3), 0.8))
    lienzo = Image.new("RGB", (S, S), tela)     # lo transparente lleva el color de la tela:
    capa = Image.new("L", (S, S), 0)            # asi el filtrado no oscurece el contorno
    pos = ((S - w) // 2, MARGEN)
    lienzo.paste(rgb, pos, alfa)
    capa.paste(alfa, pos)
    lienzo.putalpha(capa)
    return lienzo


def pinzas(lienzo):
    """Donde agarran las pinzas: el primer pixel de tela desde arriba en cada x."""
    a = np.asarray(lienzo.getchannel("A"))
    puntos = []
    for fx in PINZAS_X:
        x = round(fx * S)
        col = np.nonzero(a[:, x] > 128)[0]
        y = int(col[0]) if len(col) else MARGEN
        puntos.append([round(fx, 3), round(1 - (y + 6) / S, 3)])   # v desde abajo, 6 px adentro
    return puntos


def procesar(slug):
    OUT.mkdir(parents=True, exist_ok=True)
    datos = {}
    for lado in LADOS:
        im = Image.open(SRC / f"{slug}-{lado}.webp").convert("RGB")
        m = mascara(slug, lado, im)
        if lado == "frente":
            datos["tela"] = "#%02x%02x%02x" % color_tela(im, m)
        tela = tuple(int(datos["tela"][i:i + 2], 16) for i in (1, 3, 5))
        lienzo = encuadrar(im, m, tela)
        if lado == "frente":
            datos["pinzas"] = pinzas(lienzo)
        for sufijo, lado_px in TAMANOS:
            img = lienzo if lado_px == S else lienzo.resize((lado_px, lado_px), Image.LANCZOS)
            img.save(OUT / f"{slug}-{lado}{sufijo}.webp", "WEBP", quality=86 if lado_px == S else 84, method=6)
    return datos


def main():
    lista = todas()
    pedidas = sys.argv[1:] or lista
    telas = json.loads(TELAS.read_text(encoding="utf-8")) if TELAS.exists() else {}
    for slug in pedidas:
        telas[slug] = procesar(slug)
        print(slug, telas[slug])
    orden = {s: telas[s] for s in lista if s in telas}
    TELAS.write_text(json.dumps(orden, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
