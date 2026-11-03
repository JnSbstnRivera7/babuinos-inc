// Graba en video el recorrido de /selva, como lo vería alguien bajando la
// página: un Chrome sin ventana que SÍ dibuja WebGL (el panel del navegador de
// Claude no corre frames), un guion de scroll y ffmpeg para armar el MP4.
//
//   node scripts/grabar-selva.mjs http://localhost:3063/selva selva.mp4
//   node scripts/grabar-selva.mjs http://localhost:3063/selva selva-celular.mp4 movil
//
// El guion va en posiciones de lectura: el tramo k de la página va de k a k + 1
// (entrada, portada de sección, piezas…, cierre). Recorre cada portada y la
// primera pieza de su sección despacio, el resto rápido, y termina en el cierre.
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";

const [, , url, salida, modo = "escritorio"] = process.argv;
if (!url || !salida) {
  console.error("Uso: node scripts/grabar-selva.mjs <url> <salida.mp4> [escritorio|movil]");
  process.exit(1);
}
const movil = modo === "movil";
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const puerto = 9600 + Math.floor(Math.random() * 300);
const carpeta = mkdtempSync(join(tmpdir(), "grabar-selva-"));

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--use-angle=d3d11", // dibuja WebGL con la GPU de la máquina
    `--remote-debugging-port=${puerto}`,
    `--user-data-dir=${join(carpeta, "perfil")}`,
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "--no-first-run",
    // sin esto el screencast manda cuadros a la medida lógica (390 px) aunque se emule 2x
    ...(movil ? ["--force-device-scale-factor=2"] : []),
    "about:blank",
  ],
  { stdio: "ignore" },
);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let version;
for (let i = 0; i < 60 && !version; i++) {
  try {
    version = await (await fetch(`http://127.0.0.1:${puerto}/json/version`)).json();
  } catch {
    await dormir(250);
  }
}
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

let n = 0;
let sesion;
let grabando = false;
const pendientes = new Map();
const cuadros = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pendientes.has(m.id)) {
    pendientes.get(m.id)(m);
    pendientes.delete(m.id);
  } else if (m.method === "Page.screencastFrame") {
    if (grabando) cuadros.push({ t: m.params.metadata.timestamp, data: m.params.data });
    const ack = { id: ++n, method: "Page.screencastFrameAck", params: { sessionId: m.params.sessionId }, sessionId: sesion };
    ws.send(JSON.stringify(ack));
  }
});
const cmd = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const i = ++n;
    pendientes.set(i, (m) => (m.error ? rej(new Error(method + ": " + JSON.stringify(m.error))) : res(m.result)));
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });

const { targetId } = await cmd("Target.createTarget", { url: "about:blank" });
({ sessionId: sesion } = await cmd("Target.attachToTarget", { targetId, flatten: true }));
const s = (m, p) => cmd(m, p, sesion);
await s("Page.enable");
await s("Runtime.enable");
const [ancho, alto] = movil ? [390, 844] : [1440, 900];
await s("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: movil ? 2 : 1, mobile: movil });
if (movil) await s("Emulation.setTouchEmulationEnabled", { enabled: true });
await s("Page.navigate", { url });
await dormir(9000); // carga, texturas y (en dev) compilación
// La píldora de "Instalar app" tapa el centro: se cierra, como haría la gente.
await s("Runtime.evaluate", {
  expression: `[...document.querySelectorAll('button')].find(b => /cerrar|close|×/i.test(b.getAttribute('aria-label') || b.textContent || '') && b.closest('[class*=fixed]'))?.click()`,
});

// El guion sale de la página: cada portada de sección, su primera pieza
// completa, el resto de la sección rápido, y el cierre. [posición, segundos]
const { result } = await s("Runtime.evaluate", {
  expression: `(() => { const tr = [...document.querySelectorAll('[data-tramo]')];
    return { total: tr.length, portadas: tr.flatMap((t, i) => t.hasAttribute('data-portada') ? [i] : []) }; })()`,
  returnByValue: true,
});
const { total, portadas } = result.value;
const guion = [[0.5, 1.6]];
for (const k of portadas) guion.push([k + 0.5, 3.4], [k + 1.95, 7]);
guion.push([total - 0.45, 5], [total - 0.45, 2.4]);
await s("Runtime.evaluate", {
  expression: `window.__irA = (P, seg) => new Promise(listo => {
    const tr = [...document.querySelectorAll('[data-tramo]')];
    const el = tr[0].parentElement;
    const ini = el.getBoundingClientRect().top + scrollY;
    const b = tr.map(t => t.getBoundingClientRect().top + scrollY - ini); b.push(el.offsetHeight);
    const k = Math.min(tr.length - 1, Math.floor(P));
    const y1 = Math.max(0, ini + b[k] + (P - k) * (b[k + 1] - b[k]) - innerHeight / 2);
    const y0 = scrollY, t0 = performance.now(), d = seg * 1000;
    const suave = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const paso = ahora => {
      const f = Math.min(1, (ahora - t0) / d);
      scrollTo(0, y0 + (y1 - y0) * suave(f));
      f < 1 ? requestAnimationFrame(paso) : listo();
    };
    requestAnimationFrame(paso);
  })`,
});

await s("Page.startScreencast", { format: "jpeg", quality: 88, everyNthFrame: 1 });
grabando = true;
for (const [P, seg] of guion) await s("Runtime.evaluate", { expression: `window.__irA(${P}, ${seg})`, awaitPromise: true });
grabando = false;
await s("Page.stopScreencast");
await cmd("Browser.close").catch(() => {});
chrome.kill();

// Cada cuadro con la duración que de verdad estuvo en pantalla → 30 fps.
let lista = "ffconcat version 1.0\n";
cuadros.forEach((c, i) => {
  const archivo = `c${String(i).padStart(5, "0")}.jpg`;
  writeFileSync(join(carpeta, archivo), Buffer.from(c.data, "base64"));
  const dur = i < cuadros.length - 1 ? cuadros[i + 1].t - c.t : 1 / 30;
  lista += `file ${archivo}\nduration ${dur.toFixed(4)}\n`;
});
writeFileSync(join(carpeta, "lista.txt"), lista);
const r = spawnSync(
  ffmpeg,
  [
    "-y", "-f", "concat", "-safe", "0", "-i", join(carpeta, "lista.txt"),
    "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-movflags", "+faststart", salida,
  ],
  { encoding: "utf8" },
);
rmSync(carpeta, { recursive: true, force: true });
console.log(r.status === 0 ? `${cuadros.length} cuadros → ${salida}` : r.stderr.slice(-800));
process.exit(r.status === 0 ? 0 : 1);
