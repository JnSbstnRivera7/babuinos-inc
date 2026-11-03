import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { fotoSelva, type PiezaSelva, type SeccionSelva, type Tramo } from "@/lib/selva";

/* ════════════════════════════════════════════════════════════
   El tendedero en la selva de cemento, por secciones.

   Arriba cuelgan las estampadas, una sección tras otra, con una columna de
   concreto entre secciones que lleva su nombre en esténcil. Abajo, entre la
   segunda columna y la última, cuelgan las básicas: el recorrido baja al
   final y vuelve por ellas.

   Todo se ordena por una POSICIÓN de lectura que viene del scroll: el tramo k
   de la página va de k a k + 1 (entrada, sección, pieza…, salida). La cámara,
   la camiseta que se suelta, el giro, el aerosol y el teñido son funciones de
   esa posición, así que subir y bajar el scroll los devuelve igual. El viento,
   el polvo, la luz y el cursor sí corren con el reloj: son ambiente.
   ════════════════════════════════════════════════════════════ */

const SEP = 2.75; // entre camisetas, en metros de escena
const ENTRE_SECCIONES = 1.7; // aire de más donde va la columna
const TAM = 1.9; // lado del plano de cada camiseta (la foto es cuadrada)
const Z_LINEA = -4;
const Y_CUERDA = 1.55;
const Y_ABAJO = -1.45;
const PILAR = { ancho: 0.9, fondo: 0.7, alto: 10.5, y: 0.25 };
const UP = new Vector3(0, 1, 0);

/* La luz de cada sección: atardecer, hora azul, mañana (y se repiten). */
const AMBIENTES = [
  { niebla: "#2b2233", rayos: "#ffb27a", tinte: [1.0, 0.9, 0.86], brillo: 0.62 },
  { niebla: "#1b2232", rayos: "#9db7ff", tinte: [0.8, 0.88, 1.06], brillo: 0.55 },
  { niebla: "#2d2b28", rayos: "#fff0d6", tinte: [1.0, 0.98, 0.94], brillo: 0.72 },
];

export interface OpcionesEscena {
  secciones: SeccionSelva[];
  tramos: Tramo[];
  movil: boolean;
  fondo: string;
  /** La familia de la letra de títulos del sitio, para los esténciles. */
  fuente: string;
  /** En cada cuadro, con la posición ya suavizada: mueve los textos. */
  alCuadro?: (posicion: number) => void;
  /** Cuando ya hay algo que ver (fondo y primeras camisetas). */
  alEstarLista?: () => void;
}

export interface Escena {
  irA(posicion: number, inmediato?: boolean): void;
  /** Cursor sobre el lienzo, de -1 a 1; null cuando sale. */
  puntero(x: number | null, y?: number): void;
  destruir(): void;
}

/* ─── Curvas de tiempo ─── */
const seg = (x: number, a: number, b: number) => MathUtils.clamp((x - a) / (b - a), 0, 1);
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eob = (x: number, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

/* ─── Shaders ─── */
const RUIDO = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

const CAMISA_VERT = /* glsl */ `
  uniform float uTiempo;
  uniform float uFase;
  uniform float uSuelta;
  uniform float uViento;
  uniform vec3 uRayoO;
  uniform vec3 uRayoD;
  uniform float uRafaga;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosVista;

  // Colgada: quieta en las pinzas, cada vez más libre hacia el ruedo.
  // Suelta (flotando frente a la cámara): toda la tela se mueve, poco.
  vec3 ondear(vec2 uv) {
    float t = uTiempo;
    float colgada = pow(smoothstep(0.92, 0.22, uv.y), 1.4);
    float libre = (0.35 + 0.65 * (1.0 - uv.y)) * 0.55;
    float amp = mix(colgada, libre, uSuelta) * uViento;
    float ola = sin(uv.x * 3.2 + t * 1.8 + uFase) * 0.55
              + sin(uv.x * 7.1 - t * 2.6 + uFase * 1.7 + uv.y * 3.0) * 0.22
              + sin(uv.y * 5.0 + t * 1.3 + uFase * 0.6) * 0.18;
    float z = ola * 0.085 * amp + sin(uv.x * 3.14159) * 0.035 * amp;
    float x = sin(t * 1.25 + uv.y * 2.2 + uFase) * 0.022 * amp;
    float y = -abs(ola) * 0.012 * amp;
    return vec3(x, y, z);
  }

  // Y donde pasa el cursor, una ráfaga empuja la tela.
  vec3 desplazar(vec2 uv, vec3 pos) {
    vec3 d = ondear(uv);
    vec3 pw = (modelMatrix * vec4(pos, 1.0)).xyz;
    float cerca = smoothstep(0.8, 0.0, length(cross(pw - uRayoO, uRayoD)));
    float suelto = mix(pow(smoothstep(0.92, 0.3, uv.y), 1.2), 1.0, uSuelta);
    d.z -= cerca * uRafaga * suelto * (0.24 + 0.08 * sin(uTiempo * 11.0 + uv.x * 9.0));
    d.x += cerca * uRafaga * suelto * 0.05 * sin(uTiempo * 7.0 + uv.y * 6.0);
    return d;
  }

  void main() {
    vUv = uv;
    vec3 p = position + desplazar(uv, position);
    float e = 0.012;
    vec3 ox = vec3(e * ${TAM.toFixed(2)}, 0.0, 0.0);
    vec3 oy = vec3(0.0, e * ${TAM.toFixed(2)}, 0.0);
    vec3 px = position + ox + desplazar(uv + vec2(e, 0.0), position + ox);
    vec3 py = position + oy + desplazar(uv + vec2(0.0, e), position + oy);
    vNormal = normalize(normalMatrix * normalize(cross(px - p, py - p)));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vPosVista = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const CAMISA_FRAG = /* glsl */ `
  uniform sampler2D uFrente;
  uniform sampler2D uEspalda;
  uniform float uTieneEspalda;
  uniform vec3 uTela;
  uniform vec3 uCrudo;
  uniform float uModo;
  uniform float uPintura;
  uniform float uTenido;
  uniform float uAtenuar;
  uniform float uTiempo;
  uniform vec3 uNiebla;
  uniform float uNieblaCerca;
  uniform float uNieblaLejos;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosVista;
  ${RUIDO}

  // El aerosol pasa en franjas de arriba abajo, en zigzag, como quien pinta
  // con la lata. Cada punto se pinta en el momento en que la boquilla le pasa
  // más cerca; las franjas vecinas se tocan, así no quedan cortes rectos.
  const float BANDAS = 6.0;
  float momento(vec2 uv) {
    // el pulso de la mano: las pasadas no son rectas
    float y = 1.0 - uv.y + (ruido(uv * vec2(6.0, 2.0)) - 0.5) * 0.08
                         + (ruido(uv * vec2(28.0, 9.0)) - 0.5) * 0.03;
    float kc = floor(y * BANDAS);
    float mejor = 9.0;
    for (int j = -1; j <= 1; j++) {
      float k = kc + float(j);
      if (k < 0.0 || k > BANDAS - 1.0) continue;
      float d = abs(y - (k + 0.5) / BANDAS) * BANDAS;
      float u = mod(k, 2.0) < 0.5 ? uv.x : 1.0 - uv.x;
      // lejos del centro de la pasada llega menos pintura, y más tarde
      float tarde = smoothstep(0.3, 0.95, d) * 0.7 + smoothstep(0.85, 1.5, d) * 3.0;
      mejor = min(mejor, (k + u + tarde) / BANDAS);
    }
    return mejor;
  }

  void main() {
    bool frente = gl_FrontFacing;
    vec2 uv = frente ? vUv : vec2(1.0 - vUv.x, vUv.y);
    vec4 c = frente ? texture2D(uFrente, uv) : texture2D(uEspalda, uv);
    // Mientras no llega la espalda grande, la tela lisa con la silueta del frente.
    if (!frente && uTieneEspalda < 0.5) c = vec4(uTela, texture2D(uFrente, uv).a);
    if (c.a < 0.04) discard;
    vec3 color = c.rgb;

    // Estampadas: la espalda se pinta con aerosol.
    if (!frente && uModo < 0.5 && uPintura < 1.0) {
      float t = momento(uv);
      float borde = ruido(uv * vec2(22.0, 34.0)) * 0.035 + ruido(uv * 90.0) * 0.015;
      float cubierto = clamp((uPintura - t + borde) / 0.014, 0.0, 1.0);
      // las gotas redondas que llegan antes que el chorro
      vec2 g = uv * 150.0;
      vec2 id = floor(g);
      vec2 f = fract(g) - 0.5 - (vec2(hash(id), hash(id + 3.7)) - 0.5) * 0.4;
      float r = 0.12 + 0.2 * hash(id + 9.1);
      float gota = (1.0 - smoothstep(r * 0.7, r, length(f))) * step(0.8, hash(id + 1.3)) * step(t - 0.035, uPintura);
      cubierto = max(cubierto, gota * 0.9);
      float fresca = cubierto * smoothstep(0.05, 0.0, uPintura - t);
      // la espalda todavía sin pintar: la tela lavada, no un color plano
      float lavado = ruido(uv * vec2(9.0, 22.0)) * 0.55 + ruido(uv * 70.0) * 0.3 + ruido(uv * 190.0) * 0.15;
      vec3 lisa = uTela * (0.93 + 0.14 * lavado) + (lavado - 0.5) * 0.018;
      color = mix(lisa, color, cubierto) + fresca * 0.07;
    }

    // Básicas: cuelgan en algodón crudo y el tinte sube desde el ruedo.
    if (uModo > 0.5 && uTenido < 1.0) {
      float onda = (ruido(vec2(uv.x * 6.0, uTiempo * 0.35)) - 0.5) * 0.06
                 + (ruido(uv * vec2(22.0, 5.0)) - 0.5) * 0.03;
      float nivel = uTenido * 1.2 - 0.1;
      float y = uv.y - onda;
      float tenida = smoothstep(nivel + 0.012, nivel - 0.012, y);
      float mojada = smoothstep(0.07, 0.0, abs(y - nivel)) * tenida;
      vec3 crudo = uCrudo * (0.95 + 0.08 * ruido(uv * 120.0));
      color = mix(crudo, color, tenida) * (1.0 - mojada * 0.28);
    }

    vec3 n = normalize(vNormal) * (frente ? 1.0 : -1.0);
    vec3 luz = normalize(vec3(-0.35, 0.55, 0.75));
    float difusa = dot(n, luz) * 0.5 + 0.5;
    vec3 vista = normalize(-vPosVista);
    float rasante = pow(1.0 - abs(dot(n, vista)), 2.5);
    color = color * (vec3(0.80) + vec3(1.0, 0.94, 0.88) * 0.30 * difusa)
          + vec3(1.0, 0.55, 0.45) * rasante * 0.10;
    color *= 1.0 - uAtenuar;

    float niebla = smoothstep(uNieblaCerca, uNieblaLejos, length(vPosVista));
    gl_FragColor = vec4(mix(color, uNiebla, niebla), c.a);
    #include <colorspace_fragment>
  }
`;

const PLANO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/* El fondo va pegado a la cámara (como un cielo) y la foto se corre poco a
   poco con el recorrido: así siempre cubre el cuadro y aun así se siente lejos.
   Cuando una camiseta flota al frente, se desenfoca más (el foco es ella). */
const FONDO_FRAG = /* glsl */ `
  uniform sampler2D uFoto;
  uniform vec3 uNiebla;
  uniform vec2 uEscala;
  uniform vec2 uDesplaza;
  uniform vec3 uTinte;
  uniform float uBrillo;
  uniform float uDesenfoque;
  varying vec2 vUv;
  void main() {
    vec2 uv = 0.5 + (vUv - 0.5) * uEscala + uDesplaza;
    vec3 c = texture2D(uFoto, uv, uDesenfoque).rgb;
    float gris = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(gris), c, 0.85) * uBrillo * uTinte;
    c = mix(c, uNiebla, 0.22 + 0.25 * smoothstep(0.45, 0.0, vUv.y));
    vec2 v = vUv - 0.5;
    c *= 1.0 - dot(v, v) * 0.9;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

/* Haces de luz entre la selva: planos largos, suaves, que titilan despacio. */
const RAYO_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTiempo;
  uniform float uFase;
  uniform float uFuerza;
  varying vec2 vUv;
  void main() {
    float haz = pow(1.0 - abs(vUv.x - 0.5) * 2.0, 2.0);
    float largo = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    float titila = 0.7 + 0.3 * sin(uTiempo * 0.6 + uFase) * sin(uTiempo * 0.23 + uFase * 2.0);
    gl_FragColor = vec4(uColor * haz * largo * titila * uFuerza, 1.0);
    #include <colorspace_fragment>
  }
`;

const POLVO_VERT = /* glsl */ `
  attribute vec3 aSemilla;
  uniform float uTiempo;
  uniform float uEscala;
  varying float vBrillo;
  void main() {
    vec3 p = position;
    p.y += sin(uTiempo * 0.35 + aSemilla.x * 6.28) * 0.18;
    p.x += sin(uTiempo * 0.22 + aSemilla.y * 6.28) * 0.25;
    p.z += cos(uTiempo * 0.27 + aSemilla.z * 6.28) * 0.2;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uEscala * (0.6 + aSemilla.z) / -mv.z;
    vBrillo = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTiempo * 1.3 + aSemilla.y * 20.0));
  }
`;

const POLVO_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vBrillo;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vBrillo * 0.5;
    gl_FragColor = vec4(uColor * a, 1.0);
    #include <colorspace_fragment>
  }
`;

/* La nube de pintura en la boquilla: toma el color del estampado justo ahí. */
const NUBE_VERT = /* glsl */ `
  attribute vec3 aSemilla;
  uniform float uTiempo;
  uniform vec3 uBoquilla;
  uniform vec3 uHacia;
  uniform float uEscala;
  varying float vAlfa;
  void main() {
    float vida = fract(uTiempo * 1.7 + aSemilla.x);
    vec3 abre = (vec3(aSemilla.y, aSemilla.z, fract(aSemilla.x * 7.0)) * 2.0 - 1.0) * 0.11 * vida;
    vec3 p = uBoquilla + uHacia * (0.03 + 0.14 * (1.0 - vida)) + abre;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uEscala * (0.4 + vida) / -mv.z;
    vAlfa = (1.0 - vida) * vida * 4.0;
  }
`;

const NUBE_FRAG = /* glsl */ `
  uniform sampler2D uEspalda;
  uniform vec2 uPunto;
  uniform float uActiva;
  varying float vAlfa;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    vec3 c = texture2D(uEspalda, uPunto, 2.0).rgb;
    gl_FragColor = vec4(c, smoothstep(0.5, 0.05, d) * vAlfa * uActiva * 0.5);
    #include <colorspace_fragment>
  }
`;

/* Hojas en primer plano: van pegadas a la cámara y pasan con el paralaje de
   su x, envolviendo, así siempre hay selva en los bordes del cuadro. */
const HOJA_VERT = /* glsl */ `
  attribute vec4 aHoja;   // x, y, z (en la cámara), escala
  attribute vec2 aGiro;   // celda del atlas, ángulo
  uniform float uCamX;
  uniform float uTiempo;
  uniform float uAncho;
  varying vec2 vUv;
  varying float vCelda;
  void main() {
    float x = mod(aHoja.x - uCamX * 0.9 + uAncho * 0.5, uAncho) - uAncho * 0.5;
    float a = aGiro.y + sin(uTiempo * 0.7 + aGiro.y * 3.0) * 0.06;
    vec2 q = position.xy * aHoja.w;
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    vUv = uv;
    vCelda = aGiro.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(x + q.x, aHoja.y + q.y, aHoja.z, 1.0);
  }
`;

const HOJA_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec2 vUv;
  varying float vCelda;
  void main() {
    vec2 celda = vec2(mod(vCelda, 2.0), floor(vCelda / 2.0));
    vec4 c = texture2D(uAtlas, (vUv + celda) * 0.5);
    if (c.a < 0.02) discard;
    gl_FragColor = vec4(c.rgb * 0.55, c.a);
    #include <colorspace_fragment>
  }
`;

/* ─── Texturas hechas a mano en un canvas: nada que descargar ─── */
function atlasHojas(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const verdes = ["#1f4d2e", "#2a5e34", "#173d26", "#2f6a3a"];
  for (let k = 0; k < 4; k++) {
    g.save();
    g.translate((k % 2) * 256 + 128, Math.floor(k / 2) * 256 + 128);
    g.filter = "blur(3px)"; // fuera de foco: está muy cerca de la cámara
    const hojas = 3 + k;
    for (let h = 0; h < hojas; h++) {
      g.save();
      g.rotate(-0.9 + (h / Math.max(1, hojas - 1)) * 1.8);
      g.fillStyle = verdes[(h + k) % verdes.length];
      g.beginPath();
      g.moveTo(0, 6);
      g.bezierCurveTo(-34, -40, -18, -96, 0, -118);
      g.bezierCurveTo(18, -96, 34, -40, 0, 6);
      g.fill();
      g.strokeStyle = "rgba(160,200,140,0.25)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 4);
      g.lineTo(0, -112);
      g.stroke();
      g.restore();
    }
    g.restore();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* Concreto a la vista, como el de los puentes de Bogotá: manchas suaves, grano,
   las juntas del encofrado y los huecos de los pasadores. */
function texturaConcreto(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#8b8781";
  g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    const r = 20 + Math.random() * 70;
    const mancha = g.createRadialGradient(x, y, 0, x, y, r);
    mancha.addColorStop(0, Math.random() < 0.45 ? "rgba(172,168,160,0.22)" : "rgba(58,55,52,0.22)");
    mancha.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = mancha;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const img = g.getImageData(0, 0, 256, 512);
  for (let k = 0; k < img.data.length; k += 4) {
    const d = (Math.random() - 0.5) * 26;
    img.data[k] += d;
    img.data[k + 1] += d;
    img.data[k + 2] += d;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 5; i++) {
    const x = Math.random() * 256;
    const chorro = g.createLinearGradient(x, 0, x, 512);
    chorro.addColorStop(0, "rgba(45,42,40,0.18)");
    chorro.addColorStop(1, "rgba(45,42,40,0)");
    g.fillStyle = chorro;
    g.fillRect(x, 0, 2 + Math.random() * 4, 512);
  }
  g.fillStyle = "rgba(38,36,33,0.5)";
  for (let y = 128; y <= 512; y += 128) g.fillRect(0, y - 1, 256, 2);
  for (let y = 64; y < 512; y += 128) {
    for (const x of [64, 192]) {
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  // el lienzo es el doble de alto que de ancho; la columna, ~12 veces
  t.repeat.set(1, Math.round(PILAR.alto / (PILAR.ancho * 2)));
  return t;
}

/* El nombre de la sección pintado con plantilla en la columna, de abajo arriba. */
function estarcido(texto: string, fuente: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1024;
  const g = c.getContext("2d")!;
  g.translate(128, 512);
  g.rotate(-Math.PI / 2);
  let tam = 190;
  g.font = `${tam}px ${fuente}`;
  while (g.measureText(texto).width > 940 && tam > 60) {
    tam -= 6;
    g.font = `${tam}px ${fuente}`;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  // el rocío alrededor de las letras y después la pintura
  g.shadowColor = "rgba(243,233,226,0.55)";
  g.shadowBlur = 16;
  g.fillStyle = "rgba(243,233,226,0.35)";
  g.fillText(texto, 0, 6);
  g.shadowBlur = 0;
  g.fillStyle = "rgba(243,233,226,0.9)";
  g.fillText(texto, 0, 6);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // poros del concreto: la pintura no entra en todas partes
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + Math.random() * 0.6})`;
    g.fillRect(Math.random() * 256, Math.random() * 1024, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

type Colgada = {
  pieza: PiezaSelva;
  seccion: number;
  tramo: number;
  x: number;
  yCuerda: number;
  yLinea: number;
  grupo: Group;
  malla: Mesh;
  mat: ShaderMaterial;
  pinzas: Mesh[];
  linea?: Texture;
  frenteHi?: Texture;
  espaldaHi?: Texture;
  cargandoLinea: boolean;
  falloLinea: boolean;
  falloHi: boolean;
};

/* ─── La escena ─── */
export async function crearEscena(canvas: HTMLCanvasElement, op: OpcionesEscena): Promise<Escena> {
  const { secciones, tramos, movil } = op;
  let vivo = true;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, movil ? 1.5 : 2));

  const ambiente = {
    niebla: new Color(AMBIENTES[0].niebla),
    rayos: new Color(AMBIENTES[0].rayos),
    tinte: new Vector3(...AMBIENTES[0].tinte),
    brillo: AMBIENTES[0].brillo,
  };
  renderer.setClearColor(ambiente.niebla, 1);

  const scene = new Scene();
  scene.fog = new Fog(ambiente.niebla, 8, 34);
  const camera = new PerspectiveCamera(movil ? 52 : 40, 1, 0.05, 160);
  scene.add(camera);
  scene.add(new HemisphereLight("#c9b6d6", "#2a2420", 1.6));
  const sol = new DirectionalLight("#ffd1a8", 1.4);
  sol.position.set(-4, 6, 5);
  scene.add(sol);

  const loader = new TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cargar = async (url: string) => {
    const t = await loader.loadAsync(url);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };
  const desechables: { dispose(): void }[] = [];

  /* ─── Dónde cuelga cada pieza ─── */
  type Lugar = { pieza: PiezaSelva; seccion: number; tramo: number; x: number; abajo: boolean };
  const lugares: Lugar[] = [];
  const pilares: { x: number; texto: string; yTexto: number }[] = [];
  let x = 0;
  let previa = -1;
  tramos.forEach((t, k) => {
    if (t.tipo !== "pieza") return;
    const pieza = secciones[t.seccion].piezas[t.pieza];
    if (pieza.basica) return;
    if (previa === -1) pilares.push({ x: -1.95, texto: secciones[t.seccion].titulo, yTexto: 1.0 });
    else if (t.seccion !== previa) {
      pilares.push({ x: x - SEP + (SEP + ENTRE_SECCIONES) / 2, texto: secciones[t.seccion].titulo, yTexto: 1.0 });
      x += ENTRE_SECCIONES;
    }
    lugares.push({ pieza, seccion: t.seccion, tramo: k, x, abajo: false });
    x += SEP;
    previa = t.seccion;
  });
  if (!pilares.length) pilares.push({ x: -1.95, texto: "", yTexto: 1.0 });
  const xFinArriba = Math.max(0, x - SEP);
  const basicas = tramos.flatMap((t, k) =>
    t.tipo === "pieza" && secciones[t.seccion].piezas[t.pieza].basica
      ? [{ pieza: secciones[t.seccion].piezas[t.pieza], seccion: t.seccion, tramo: k }]
      : [],
  );
  const xPilarFin = xFinArriba + 1.95;
  pilares.push({ x: xPilarFin, texto: basicas.length ? secciones[basicas[0].seccion].titulo : "", yTexto: -2.0 });
  // Abajo: entre la segunda columna (o la primera) y la última, de derecha a izquierda.
  const xIniAbajo = pilares.length > 2 ? pilares[1].x : pilares[0].x;
  const pasoAbajo = basicas.length ? (xPilarFin - xIniAbajo) / basicas.length : 0;
  basicas.forEach((b, j) => lugares.push({ ...b, x: xPilarFin - (j + 0.5) * pasoAbajo, abajo: true }));
  lugares.sort((a, b) => a.tramo - b.tramo);

  /* ─── Fondo ─── */
  const fotoFondo = await cargar(op.fondo);
  const matFondo = new ShaderMaterial({
    uniforms: {
      uFoto: { value: fotoFondo },
      uNiebla: { value: ambiente.niebla },
      uEscala: { value: new Vector2(1, 1) },
      uDesplaza: { value: new Vector2() },
      uTinte: { value: ambiente.tinte },
      uBrillo: { value: ambiente.brillo },
      uDesenfoque: { value: 1.2 },
    },
    vertexShader: PLANO_VERT,
    fragmentShader: FONDO_FRAG,
    depthWrite: false,
    depthTest: false,
  });
  const fondo = new Mesh(new PlaneGeometry(1, 1), matFondo);
  fondo.renderOrder = -1;
  fondo.frustumCulled = false;
  camera.add(fondo);
  const margenFondo = new Vector2();
  desechables.push(fotoFondo, matFondo, fondo.geometry);
  const aspectoFoto = fotoFondo.image ? fotoFondo.image.width / fotoFondo.image.height : 1.79;

  /* ─── Columnas, con el nombre de cada sección ─── */
  const concreto = texturaConcreto();
  const matColumna = new MeshLambertMaterial({ map: concreto });
  const geoColumna = new BoxGeometry(PILAR.ancho, PILAR.alto, PILAR.fondo);
  const zColumna = Z_LINEA - 0.2;
  for (const p of pilares) {
    const col = new Mesh(geoColumna, matColumna);
    col.position.set(p.x, PILAR.y, zColumna);
    scene.add(col);
  }
  desechables.push(concreto, matColumna, geoColumna);
  const geoEstarcido = new PlaneGeometry(PILAR.ancho * 0.86, 2.6);
  desechables.push(geoEstarcido);
  (async () => {
    try {
      await document.fonts.load(`190px ${op.fuente}`);
    } catch {
      /* sin la letra queda la del sistema; el esténcil sale igual */
    }
    if (!vivo) return;
    for (const p of pilares) {
      if (!p.texto) continue;
      const tx = estarcido(p.texto.toUpperCase(), op.fuente);
      const mat = new MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false });
      const plano = new Mesh(geoEstarcido, mat);
      plano.position.set(p.x, p.yTexto, zColumna + PILAR.fondo / 2 + 0.004);
      scene.add(plano);
      desechables.push(tx, mat);
    }
  })();

  /* ─── Las cuerdas: arriba las estampadas, abajo las básicas ─── */
  const vPinza = (p: PiezaSelva) => (p.pinzas[0][1] + p.pinzas[1][1]) / 2;
  const cuerda = (puntos: Vector3[]) => {
    if (puntos.length < 2) return;
    const geo = new TubeGeometry(new CatmullRomCurve3(puntos), 40 * puntos.length, 0.012, 6, false);
    scene.add(new Mesh(geo, matCuerda));
    desechables.push(geo);
  };
  const matCuerda = new MeshBasicMaterial({ color: "#2b231d" });
  desechables.push(matCuerda);
  const amarre = (px: number, haciaDerecha: boolean, y: number) =>
    new Vector3(px + (haciaDerecha ? 1 : -1) * (PILAR.ancho / 2 - 0.03), y, Z_LINEA - 0.05);

  const arriba = lugares.filter((l) => !l.abajo);
  const puntosArriba: Vector3[] = [amarre(pilares[0].x, true, 2.05)];
  arriba.forEach((l, i) => {
    for (const [u] of l.pieza.pinzas) puntosArriba.push(new Vector3(l.x + (u - 0.5) * TAM, Y_CUERDA, Z_LINEA));
    const sig = arriba[i + 1];
    if (!sig) return;
    if (sig.seccion !== l.seccion) {
      const pilar = pilares.find((p) => p.x > l.x && p.x < sig.x);
      if (pilar) puntosArriba.push(amarre(pilar.x, false, 1.9), amarre(pilar.x, true, 1.9));
    } else puntosArriba.push(new Vector3((l.x + sig.x) / 2, Y_CUERDA - 0.07, Z_LINEA));
  });
  puntosArriba.push(amarre(xPilarFin, false, 2.05));
  cuerda(puntosArriba);

  const abajo = lugares.filter((l) => l.abajo).sort((a, b) => a.x - b.x);
  if (abajo.length) {
    const puntosAbajo: Vector3[] = [amarre(xIniAbajo, true, Y_ABAJO + 0.4)];
    abajo.forEach((l, i) => {
      for (const [u] of l.pieza.pinzas) puntosAbajo.push(new Vector3(l.x + (u - 0.5) * TAM, Y_ABAJO, Z_LINEA));
      const sig = abajo[i + 1];
      if (sig) puntosAbajo.push(new Vector3((l.x + sig.x) / 2, Y_ABAJO - 0.12, Z_LINEA));
    });
    puntosAbajo.push(amarre(xPilarFin, false, Y_ABAJO + 0.4));
    cuerda(puntosAbajo);
  }

  /* ─── Las camisetas y sus pinzas ─── */
  const geoCamisa = new PlaneGeometry(TAM, TAM, movil ? 28 : 40, movil ? 28 : 40);
  const geoPinza = new BoxGeometry(0.035, 0.1, 0.03);
  geoPinza.translate(0, -0.04, 0); // gira desde la cuerda
  const matPinza = new MeshLambertMaterial({ color: "#b8875a" });
  desechables.push(geoCamisa, geoPinza, matPinza);
  const vacia = new Texture();
  const compartidos = {
    uTiempo: { value: 0 },
    uViento: { value: 1 },
    uNiebla: { value: ambiente.niebla },
    uNieblaCerca: { value: 8 },
    uNieblaLejos: { value: 34 },
    uRayoO: { value: new Vector3() },
    uRayoD: { value: new Vector3(0, 0, -1) },
    uRafaga: { value: 0 },
    uCrudo: { value: new Color("#ddd3c2") },
  };
  const colgadas: Colgada[] = lugares.map((l, i) => {
    const yCuerda = l.abajo ? Y_ABAJO : Y_CUERDA;
    const yLinea = yCuerda - (vPinza(l.pieza) - 0.5) * TAM;
    const mat = new ShaderMaterial({
      uniforms: {
        ...compartidos,
        uFrente: { value: vacia },
        uEspalda: { value: vacia },
        uTieneEspalda: { value: 0 },
        uTela: { value: new Color(l.pieza.tela) },
        uModo: { value: l.pieza.basica ? 1 : 0 },
        uPintura: { value: 1 },
        uTenido: { value: 1 },
        uAtenuar: { value: 0 },
        uFase: { value: i * 1.7 },
        uSuelta: { value: 0 },
      },
      vertexShader: CAMISA_VERT,
      fragmentShader: CAMISA_FRAG,
      side: DoubleSide,
      alphaToCoverage: true,
    });
    const malla = new Mesh(geoCamisa, mat);
    malla.visible = false;
    const grupo = new Group();
    grupo.add(malla);
    grupo.position.set(l.x, yLinea, Z_LINEA);
    scene.add(grupo);
    const pinzas = l.pieza.pinzas.map(([u]) => {
      const pinza = new Mesh(geoPinza, matPinza);
      pinza.position.set(l.x + (u - 0.5) * TAM, yCuerda + 0.02, Z_LINEA + 0.025);
      scene.add(pinza);
      return pinza;
    });
    desechables.push(mat);
    return {
      pieza: l.pieza,
      seccion: l.seccion,
      tramo: l.tramo,
      x: l.x,
      yCuerda,
      yLinea,
      grupo,
      malla,
      mat,
      pinzas,
      cargandoLinea: false,
      falloLinea: false,
      falloHi: false,
    };
  });
  const porTramo = new Map(colgadas.map((c) => [c.tramo, c]));

  /* ─── Fotos: colgadas en chico; la que flota, en grande ─── */
  const tamLinea = movil ? "s" : "m";
  let cargasLinea = 0;
  const pedirLineas = () => {
    while (vivo && cargasLinea < 3) {
      let elegida: Colgada | undefined;
      let distancia = Infinity;
      for (const c of colgadas) {
        if (c.linea || c.cargandoLinea || c.falloLinea) continue;
        const d = Math.abs(c.x - camera.position.x) + Math.abs(c.yLinea - camera.position.y) * 3;
        if (d < distancia) {
          distancia = d;
          elegida = c;
        }
      }
      if (!elegida) return;
      const c = elegida;
      c.cargandoLinea = true;
      cargasLinea++;
      cargar(fotoSelva(c.pieza.slug, "frente", tamLinea))
        .then((tx) => {
          if (!vivo) return tx.dispose();
          c.linea = tx;
          desechables.push(tx);
          if (!c.frenteHi) c.mat.uniforms.uFrente.value = tx;
          c.malla.visible = true;
        })
        .catch(() => {
          c.falloLinea = true;
        })
        .finally(() => {
          c.cargandoLinea = false;
          cargasLinea--;
          pedirLineas();
        });
    }
  };

  let cargandoHi = false;
  const liberarHi = (c: Colgada) => {
    c.frenteHi?.dispose();
    c.espaldaHi?.dispose();
    c.frenteHi = c.espaldaHi = undefined;
    c.mat.uniforms.uFrente.value = c.linea ?? vacia;
    c.mat.uniforms.uEspalda.value = vacia;
    c.mat.uniforms.uTieneEspalda.value = 0;
  };
  /** `i`: la pieza en turno, o la que viene si la página está en una portada de sección. */
  const gestionarHi = (i: number) => {
    colgadas.forEach((c, k) => {
      if (c.frenteHi && i >= 0 && Math.abs(k - i) > 2) liberarHi(c);
    });
    if (cargandoHi || i < 0) return;
    const c = [colgadas[i], colgadas[i + 1], colgadas[i - 1]].find((c) => c && !c.frenteHi && !c.falloHi);
    if (!c) return;
    cargandoHi = true;
    Promise.all([cargar(fotoSelva(c.pieza.slug, "frente")), cargar(fotoSelva(c.pieza.slug, "espalda"))])
      .then(([frente, espalda]) => {
        if (!vivo) {
          frente.dispose();
          espalda.dispose();
          return;
        }
        c.frenteHi = frente;
        c.espaldaHi = espalda;
        c.mat.uniforms.uFrente.value = frente;
        c.mat.uniforms.uEspalda.value = espalda;
        c.mat.uniforms.uTieneEspalda.value = 1;
        c.malla.visible = true;
      })
      .catch(() => {
        c.falloHi = true;
      })
      .finally(() => {
        cargandoHi = false;
      });
  };

  /* ─── Haces de luz ─── */
  const rayos: ShaderMaterial[] = [];
  const geoRayo = new PlaneGeometry(1, 1);
  desechables.push(geoRayo);
  for (let rx = -6; rx < xPilarFin + 8; rx += movil ? 10 : 7.5) {
    const mat = new ShaderMaterial({
      uniforms: {
        uColor: { value: ambiente.rayos },
        uTiempo: compartidos.uTiempo,
        uFase: { value: rx * 0.7 },
        uFuerza: { value: 0.16 },
      },
      vertexShader: PLANO_VERT,
      fragmentShader: RAYO_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const rayo = new Mesh(geoRayo, mat);
    rayo.position.set(rx + MathUtils.randFloat(-1.5, 1.5), 1.6, Z_LINEA - 6.5);
    rayo.rotation.z = -0.42;
    rayo.scale.set(MathUtils.randFloat(1.8, 3.2), 17, 1);
    scene.add(rayo);
    rayos.push(mat);
    desechables.push(mat);
  }

  /* ─── Polvo flotando en la luz ─── */
  const nPolvo = movil ? 170 : 460;
  const posPolvo = new Float32Array(nPolvo * 3);
  const semPolvo = new Float32Array(nPolvo * 3);
  for (let k = 0; k < nPolvo; k++) {
    posPolvo.set(
      [MathUtils.randFloat(-5, xPilarFin + 5), MathUtils.randFloat(-4, 3.4), MathUtils.randFloat(Z_LINEA - 3, Z_LINEA + 4)],
      k * 3,
    );
    semPolvo.set([Math.random(), Math.random(), Math.random()], k * 3);
  }
  const geoPolvo = new BufferGeometry();
  geoPolvo.setAttribute("position", new BufferAttribute(posPolvo, 3));
  geoPolvo.setAttribute("aSemilla", new BufferAttribute(semPolvo, 3));
  const matPolvo = new ShaderMaterial({
    uniforms: { uTiempo: compartidos.uTiempo, uEscala: { value: 0 }, uColor: { value: ambiente.rayos } },
    vertexShader: POLVO_VERT,
    fragmentShader: POLVO_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  scene.add(new Points(geoPolvo, matPolvo));
  desechables.push(geoPolvo, matPolvo);

  /* ─── La nube del aerosol ─── */
  const nNube = movil ? 90 : 180;
  const semNube = new Float32Array(nNube * 3);
  for (let k = 0; k < semNube.length; k++) semNube[k] = Math.random();
  const geoNube = new BufferGeometry();
  geoNube.setAttribute("position", new BufferAttribute(new Float32Array(nNube * 3), 3));
  geoNube.setAttribute("aSemilla", new BufferAttribute(semNube, 3));
  const matNube = new ShaderMaterial({
    uniforms: {
      uTiempo: compartidos.uTiempo,
      uBoquilla: { value: new Vector3() },
      uHacia: { value: new Vector3(0, 0, 1) },
      uEscala: { value: 0 },
      uEspalda: { value: vacia },
      uPunto: { value: new Vector2(0.5, 0.5) },
      uActiva: { value: 0 },
    },
    vertexShader: NUBE_VERT,
    fragmentShader: NUBE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
  });
  const nube = new Points(geoNube, matNube);
  nube.frustumCulled = false;
  nube.renderOrder = 2;
  scene.add(nube);
  desechables.push(geoNube, matNube);

  /* ─── Hojas en primer plano, pegadas a la cámara ─── */
  const nHojas = movil ? 12 : 22;
  const atlas = atlasHojas();
  const geoHojaBase = new PlaneGeometry(1, 1);
  const geoHojas = new InstancedBufferGeometry();
  geoHojas.index = geoHojaBase.index;
  geoHojas.setAttribute("position", geoHojaBase.getAttribute("position"));
  geoHojas.setAttribute("uv", geoHojaBase.getAttribute("uv"));
  const datosHoja = new Float32Array(nHojas * 4);
  const giroHoja = new Float32Array(nHojas * 2);
  const zHojas = -1.15;
  const medioAlto = Math.tan(MathUtils.degToRad(camera.fov / 2)) * -zHojas;
  for (let k = 0; k < nHojas; k++) {
    const arribaH = k % 2 === 0;
    // El centro de la mata cae fuera del cuadro: solo asoman las puntas.
    const y = (arribaH ? 1 : -1) * medioAlto * MathUtils.randFloat(1.05, 1.3);
    datosHoja.set([MathUtils.randFloat(-6, 6), y, zHojas + MathUtils.randFloat(-0.25, 0.2), MathUtils.randFloat(0.28, 0.46)], k * 4);
    giroHoja.set([k % 4, (arribaH ? Math.PI : 0) + MathUtils.randFloat(-0.5, 0.5)], k * 2);
  }
  geoHojas.setAttribute("aHoja", new InstancedBufferAttribute(datosHoja, 4));
  geoHojas.setAttribute("aGiro", new InstancedBufferAttribute(giroHoja, 2));
  geoHojas.instanceCount = nHojas;
  const matHojas = new ShaderMaterial({
    uniforms: { uAtlas: { value: atlas }, uCamX: { value: 0 }, uTiempo: compartidos.uTiempo, uAncho: { value: 12 } },
    vertexShader: HOJA_VERT,
    fragmentShader: HOJA_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const hojas = new Mesh(geoHojas, matHojas);
  hojas.frustumCulled = false;
  hojas.renderOrder = 10;
  camera.add(hojas);
  desechables.push(atlas, geoHojaBase, geoHojas, matHojas);

  /* ─── Recorrido de la cámara, tramo por tramo ─── */
  type Toma = { p: number; cam: Vector3; mira: Vector3 };
  let tomas: Toma[] = [];
  const tomaPieza = new Map<number, Toma>();
  const distanciaVista = movil ? 6.2 : 5.0;
  let distPrimerPlano = 2.9;
  let corrimiento = new Vector3();
  const V = (a: number, b: number, c: number) => new Vector3(a, b, c);

  const calcularTomas = () => {
    const vfov = MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    // Que la camiseta suelta quepa a lo alto y a lo ancho, con aire para el texto.
    const alto = (TAM * 0.86) / 2 / (Math.tan(vfov / 2) * (movil ? 0.55 : 0.64));
    const ancho = (TAM * 0.9) / 2 / (Math.tan(hfov / 2) * (movil ? 0.92 : 0.5));
    distPrimerPlano = Math.max(alto, ancho);
    const anchoVisible = 2 * distPrimerPlano * Math.tan(hfov / 2);
    const altoVisible = 2 * distPrimerPlano * Math.tan(vfov / 2);
    // En computador, a la derecha (el texto va a la izquierda) y un poco abajo,
    // lejos del menú; en celular, arriba (el texto va abajo).
    corrimiento = movil
      ? V(0, altoVisible * 0.16, 0)
      : V(anchoVisible * 0.2, -altoVisible * 0.035, 0);

    tomas = [];
    tomaPieza.clear();
    const lejos = movil ? 1.25 : 1;
    tramos.forEach((t, k) => {
      if (t.tipo === "entrada") {
        const p0 = pilares[0].x;
        tomas.push({ p: k + 0.5, cam: V(p0 - 1.4, 1.35, Z_LINEA + 7.5 * lejos), mira: V(p0 + 2.8, 0.9, Z_LINEA) });
      } else if (t.tipo === "seccion") {
        const s = secciones[t.seccion];
        let cam: Vector3;
        let mira: Vector3;
        // La columna con el nombre: en computador al tercio derecho (el título va a
        // la izquierda), en celular al centro (el título va arriba).
        if (s.piezas[0]?.basica) {
          // Bajar: la última columna, abajo, y el tendedero de las básicas.
          cam = movil ? V(xPilarFin - 1.2, -1.75, Z_LINEA + 7.5) : V(xPilarFin - 3.6, -1.0, Z_LINEA + 6.6);
          mira = movil ? V(xPilarFin - 1.2, -2.3, Z_LINEA) : V(xPilarFin - 1.2, -1.9, Z_LINEA);
        } else {
          const pilar = pilares.find((p) => p.texto === s.titulo) ?? pilares[0];
          cam = movil ? V(pilar.x, 1.0, Z_LINEA + 6.4) : V(pilar.x - 0.3, 1.0, Z_LINEA + 5.4);
          mira = movil ? V(pilar.x, 0.95, Z_LINEA) : V(pilar.x - 1.5, 0.95, Z_LINEA);
        }
        tomas.push({ p: k + 0.3, cam, mira }, { p: k + 0.7, cam: cam.clone(), mira: mira.clone() });
      } else if (t.tipo === "pieza") {
        const c = porTramo.get(k);
        if (!c) return;
        const cam = V(c.x, c.yLinea + 0.08, Z_LINEA + distanciaVista);
        const mira = V(c.x, c.yLinea + 0.03, Z_LINEA);
        tomas.push({ p: k + 0.18, cam, mira }, { p: k + 0.82, cam: cam.clone(), mira: mira.clone() });
        tomaPieza.set(k, { p: k + 0.5, cam, mira });
      } else {
        // El cierre: la grúa sube; los dos tendederos quedan abajo en el cuadro y
        // arriba, sobre el cielo y la ciudad, va el texto.
        const x0 = pilares.length > 2 ? pilares[1].x : pilares[0].x;
        tomas.push(
          movil
            ? { p: k + 0.5, cam: V(x0 + 10, 6.5, Z_LINEA + 17), mira: V(x0 + 10, 2.2, Z_LINEA - 10) }
            : { p: k + 0.5, cam: V(x0 + 8, 6.0, Z_LINEA + 14), mira: V(x0 + 12, 2.4, Z_LINEA - 10) },
        );
      }
    });

    // El fondo, pegado a la cámara, llena el cuadro; la foto se recorta como
    // "cover" y deja un margen para correrse con el paralaje.
    const D = 120;
    const altoF = 2 * D * Math.tan(vfov / 2) * 1.02;
    fondo.scale.set(altoF * camera.aspect, altoF, 1);
    fondo.position.set(0, 0, -D);
    const zoom = 0.84;
    const [ex, ey] = camera.aspect >= aspectoFoto ? [1, aspectoFoto / camera.aspect] : [camera.aspect / aspectoFoto, 1];
    matFondo.uniforms.uEscala.value.set(ex * zoom, ey * zoom);
    margenFondo.set((1 - ex * zoom) / 2, (1 - ey * zoom) / 2);
    matHojas.uniforms.uAncho.value = 2 * -zHojas * Math.tan(hfov / 2) * 1.8 + 1.5;
  };

  const tomaEn = (p: number, cam: Vector3, mira: Vector3) => {
    if (p <= tomas[0].p) {
      cam.copy(tomas[0].cam);
      mira.copy(tomas[0].mira);
      return;
    }
    for (let k = 0; k < tomas.length - 1; k++) {
      const a = tomas[k];
      const b = tomas[k + 1];
      if (p <= b.p) {
        const f = eio(seg(p, a.p, b.p));
        cam.lerpVectors(a.cam, b.cam, f);
        mira.lerpVectors(a.mira, b.mira, f);
        return;
      }
    }
    const u = tomas[tomas.length - 1];
    cam.copy(u.cam);
    mira.copy(u.mira);
  };

  /* ─── Tamaño ─── */
  const ajustar = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    calcularTomas();
    const escala = h * renderer.getPixelRatio();
    matPolvo.uniforms.uEscala.value = escala * 0.012;
    matNube.uniforms.uEscala.value = escala * 0.05;
  };
  ajustar();
  window.addEventListener("resize", ajustar);

  /* ─── Cuadro a cuadro ─── */
  let objetivo = 0.5;
  let actual = 0.5;
  let previo = 0.5;
  let velocidad = 0;
  let anterior = performance.now();
  const reloj0 = anterior;
  const cam = new Vector3();
  const mira = new Vector3();
  const destino = new Vector3();
  const adelante = new Vector3();
  const derecha = new Vector3();
  const arribaV = new Vector3();
  const boquillaLocal = new Vector3();
  const punteroObjetivo = new Vector2();
  const punteroSuave = new Vector2();
  const punteroPrevio = new Vector2();
  let rafaga = 0;
  let raf = 0;
  const destinoAmbiente = { niebla: new Color(), rayos: new Color(), tinte: new Vector3() };

  const cuadro = (ahora: number) => {
    if (!vivo) return;
    raf = requestAnimationFrame(cuadro);
    const dt = Math.min(0.05, (ahora - anterior) / 1000);
    anterior = ahora;
    const t = (ahora - reloj0) / 1000;
    actual += (objetivo - actual) * (1 - Math.exp(-dt * 5.5));
    const P = actual;
    compartidos.uTiempo.value = t;

    // Bajar rápido levanta viento.
    velocidad += (Math.abs(P - previo) / Math.max(dt, 1e-3) - velocidad) * (1 - Math.exp(-dt * 3));
    previo = P;
    compartidos.uViento.value = 1 + Math.min(2.2, velocidad * 0.9);

    // La cámara, con un poco del cursor encima.
    tomaEn(P, cam, mira);
    punteroSuave.lerp(punteroObjetivo, 1 - Math.exp(-dt * 4));
    adelante.subVectors(mira, cam).normalize();
    derecha.crossVectors(adelante, UP).normalize();
    arribaV.crossVectors(derecha, adelante).normalize();
    camera.position.copy(cam).addScaledVector(derecha, punteroSuave.x * 0.34).addScaledVector(arribaV, punteroSuave.y * 0.18);
    camera.lookAt(mira);
    camera.updateMatrixWorld();
    // La ráfaga va justo bajo el cursor (sin suavizar); la cámara, suavizada.
    compartidos.uRayoO.value.copy(camera.position);
    compartidos.uRayoD.value.set(punteroObjetivo.x, punteroObjetivo.y, 0.5).unproject(camera).sub(camera.position).normalize();
    rafaga *= Math.exp(-dt * 2.4);
    compartidos.uRafaga.value = rafaga;

    const avance = MathUtils.clamp((cam.x - xPilarFin / 2) / (xPilarFin / 2 + 4), -1, 1);
    matFondo.uniforms.uDesplaza.value.set(
      avance * margenFondo.x * 0.9,
      MathUtils.clamp((cam.y - 0.85) * 0.25, -1, 1) * margenFondo.y,
    );
    matHojas.uniforms.uCamX.value = cam.x;

    // La luz de la sección en la que va.
    const tramo = tramos[Math.min(tramos.length - 1, Math.max(0, Math.floor(P)))];
    const seccion = "seccion" in tramo ? tramo.seccion : tramo.tipo === "salida" ? secciones.length - 1 : 0;
    const a = AMBIENTES[seccion % AMBIENTES.length];
    const mezcla = 1 - Math.exp(-dt * 1.4);
    ambiente.niebla.lerp(destinoAmbiente.niebla.set(a.niebla), mezcla);
    ambiente.rayos.lerp(destinoAmbiente.rayos.set(a.rayos), mezcla);
    ambiente.tinte.lerp(destinoAmbiente.tinte.set(a.tinte[0], a.tinte[1], a.tinte[2]), mezcla);
    ambiente.brillo += (a.brillo - ambiente.brillo) * mezcla;
    matFondo.uniforms.uBrillo.value = ambiente.brillo;
    renderer.setClearColor(ambiente.niebla, 1);
    (scene.fog as Fog).color.copy(ambiente.niebla); // Fog guarda su propia copia del color

    // La pieza en turno y cuánto flota (el foco).
    const turno = porTramo.get(Math.floor(P));
    const Lt = turno ? P - turno.tramo : 0;
    const suelta = turno ? eo(seg(Lt, 0.14, 0.32)) * (1 - eio(seg(Lt, 0.84, 0.98))) : 0;
    matFondo.uniforms.uDesenfoque.value = 1.2 + 2.2 * suelta;
    const proxima = turno ?? porTramo.get(Math.floor(P) + 1);
    gestionarHi(proxima ? colgadas.indexOf(proxima) : -1);
    pedirLineas();

    let nubeActiva = 0;
    colgadas.forEach((c) => {
      const u = c.mat.uniforms;
      const L = P - c.tramo;
      // Antes de su turno la espalda está lisa y la básica cruda; después, listas.
      if (c.pieza.basica) u.uTenido.value = seg(L, 0.36, 0.66);
      else u.uPintura.value = seg(L, 0.42, 0.64);

      if (c !== turno) {
        c.grupo.position.set(c.x, c.yLinea, Z_LINEA);
        c.grupo.rotation.set(0, 0, 0);
        u.uSuelta.value = 0;
        u.uAtenuar.value = suelta * 0.32;
        for (const p of c.pinzas) p.rotation.z = 0;
        return;
      }
      u.uAtenuar.value = 0;

      // Las pinzas se abren al soltarla y se cierran de golpe al volver.
      const abre = eo(seg(L, 0.12, 0.19)) * (1 - eob(seg(L, 0.94, 1.0), 2.2));
      c.pinzas[0].rotation.z = 0.55 * abre;
      c.pinzas[1].rotation.z = -0.55 * abre;

      // Adónde flota: delante de la toma fija de su tramo.
      const toma = tomaPieza.get(c.tramo);
      if (!toma) return;
      adelante.subVectors(toma.mira, toma.cam).normalize();
      derecha.crossVectors(adelante, UP).normalize();
      arribaV.crossVectors(derecha, adelante).normalize();
      destino
        .copy(toma.cam)
        .addScaledVector(adelante, distPrimerPlano)
        .addScaledVector(derecha, corrimiento.x)
        .addScaledVector(arribaV, corrimiento.y);
      c.grupo.position.set(c.x, c.yLinea, Z_LINEA).lerp(destino, suelta);
      c.grupo.position.y += Math.sin(Math.PI * suelta) * 0.12;
      u.uSuelta.value = suelta;

      if (c.pieza.basica) {
        // La básica no gira entera: se mece para que se vea la caída de la tela.
        c.grupo.rotation.set(0, Math.sin(Math.PI * seg(L, 0.3, 0.82)) * (movil ? 0.3 : 0.5), Math.sin(t * 0.9) * 0.025 * suelta);
        return;
      }
      // Se suelta, gira a la espalda, se pinta, se queda un momento pintada,
      // vuelve a girar y regresa a la cuerda mientras la cámara sigue.
      const giro = eio(seg(L, 0.26, 0.44)) + eio(seg(L, 0.8, 0.92));
      c.grupo.rotation.set(0, giro * Math.PI, Math.sin(t * 0.9 + c.tramo) * 0.025 * suelta);
      const pintura = u.uPintura.value as number;
      if (pintura > 0 && pintura < 1 && c.espaldaHi) {
        // La boquilla: misma cuenta que el shader (franjas en zigzag).
        const bandas = 6;
        const k = Math.min(bandas - 1, Math.floor(pintura * bandas));
        const f = pintura * bandas - k;
        const uu = k % 2 === 0 ? f : 1 - f;
        const vv = 1 - (k + 0.5) / bandas;
        // En la espalda la textura va espejada: u de la textura = 1 - u del plano.
        boquillaLocal.set((1 - uu - 0.5) * TAM, (vv - 0.5) * TAM, 0);
        c.malla.localToWorld(boquillaLocal);
        matNube.uniforms.uBoquilla.value.copy(boquillaLocal);
        matNube.uniforms.uHacia.value.copy(adelante).negate();
        matNube.uniforms.uEspalda.value = c.espaldaHi;
        matNube.uniforms.uPunto.value.set(uu, vv);
        nubeActiva = Math.min(1, pintura * 20, (1 - pintura) * 20);
      }
    });
    matNube.uniforms.uActiva.value = nubeActiva;

    renderer.render(scene, camera);
    op.alCuadro?.(P);
  };

  // Primero las que se ven al entrar; las demás detrás, por cercanía.
  tomaEn(0.5, cam, mira);
  camera.position.copy(cam);
  pedirLineas();
  await new Promise<void>((listo) => {
    const revisar = () => (colgadas.slice(0, 3).every((c) => c.linea || c.falloLinea) || !vivo ? listo() : setTimeout(revisar, 60));
    revisar();
  });
  raf = requestAnimationFrame(cuadro);
  op.alEstarLista?.();

  return {
    irA(posicion, inmediato = false) {
      objetivo = posicion;
      if (inmediato) actual = previo = posicion;
    },
    puntero(px, py = 0) {
      if (px === null) {
        punteroObjetivo.set(0, 0);
        return;
      }
      punteroObjetivo.set(px, py);
      // Mover el cursor es soplar: más rápido, más ráfaga.
      rafaga = Math.min(1, rafaga + punteroPrevio.distanceTo(punteroObjetivo) * 3);
      punteroPrevio.copy(punteroObjetivo);
    },
    destruir() {
      vivo = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", ajustar);
      for (const c of colgadas) liberarHi(c);
      for (const d of desechables) d.dispose();
      renderer.dispose();
    },
  };
}
