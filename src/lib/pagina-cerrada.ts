/**
 * La página que ve el público desde el 5-dic-2026 en CUALQUIER ruta de la
 * tienda: el cartel de "404 Not Found" en grafiti y el logo arriba a la
 * izquierda. El logo es la puerta: al tocarlo pide la clave.
 *
 * La imagen llena la pantalla sin recortarse (pedido de Juan): va entera, con
 * los bordes desvanecidos, sobre la misma escena desenfocada y teñida del verde
 * de la marca. A pantalla completa de verdad, en un celular vertical se perdía
 * medio letrero. El fondo es una miniatura ya desenfocada (2 KB) que el
 * navegador estira: no hay filtro en vivo que cueste batería.
 *
 * Es HTML suelto y no una página de React a propósito: el proxy la devuelve
 * directo, sin el layout de la tienda (que trae el WhatsApp flotante, la
 * música y el aviso de instalar, y nada de eso debe salir con la tienda
 * cerrada). Lo que usa vive en public/cerrado, fuera del candado.
 *
 * El script además borra el service worker y su caché: si no, quien ya había
 * visitado la tienda la seguiría viendo sin conexión.
 */
export const PAGINA_CERRADA = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>404 · Not Found</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#06302d">
<link rel="icon" type="image/png" href="/cerrado/icono.png">
<link rel="preload" as="image" href="/cerrado/404-fondo.webp">
<link rel="preload" as="image" href="/cerrado/404-movil.webp" media="(max-width: 640px)">
<link rel="preload" as="image" href="/cerrado/404.webp" media="(min-width: 641px)">
<style>
  :root { color-scheme: dark; --crema: #f3e9e2; --oro: #cda214; --tinta: #1e2021; }
  * { box-sizing: border-box; }
  html { background: #050b0a; }
  html, body { margin: 0; }
  body {
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    color: var(--crema);
    font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  /* La escena desenfocada a pantalla completa, con el verde de la tienda
     (.jungle-bg en globals.css) encima para que mande la marca. */
  .fondo {
    position: fixed;
    inset: 0;
    z-index: -1;
    background:
      radial-gradient(120% 90% at 15% 0%, rgba(0, 115, 108, 0.35), transparent 55%),
      linear-gradient(160deg, rgba(6, 48, 45, 0.72) 0%, rgba(10, 26, 23, 0.55) 55%, rgba(5, 11, 10, 0.82) 100%),
      url("/cerrado/404-fondo.webp") center / cover no-repeat;
  }
  header { padding: 14px 18px; }
  .logo {
    display: inline-block;
    margin: -6px;
    padding: 6px;
    border: 0;
    border-radius: 10px;
    background: none;
    cursor: pointer;
  }
  .logo img { display: block; width: auto; height: 40px; }
  .logo:focus-visible { outline: 3px solid var(--oro); outline-offset: 3px; }
  main { flex: 1; display: grid; place-items: center; align-content: center; gap: 14px; padding: 0 0 28px; }
  .cartel { margin: 0; display: grid; place-items: center; width: 100%; }
  /* Entera y lo más grande que quepa, con los bordes desvanecidos en el fondo. */
  .cartel img {
    display: block;
    width: auto;
    height: auto;
    max-width: 100%;
    max-height: calc(100vh - 130px);
    max-height: calc(100dvh - 130px);
    -webkit-mask-image:
      linear-gradient(to right, transparent 0, #000 9%, #000 91%, transparent 100%),
      linear-gradient(to bottom, transparent 0, #000 9%, #000 91%, transparent 100%);
    -webkit-mask-composite: source-in;
    mask-image:
      linear-gradient(to right, transparent 0, #000 9%, #000 91%, transparent 100%),
      linear-gradient(to bottom, transparent 0, #000 9%, #000 91%, transparent 100%);
    mask-composite: intersect;
  }
  .nota {
    margin: 0;
    text-align: center;
    font: 700 12px/1.4 ui-monospace, Consolas, monospace;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: rgba(243, 233, 226, 0.6);
  }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  dialog {
    width: min(360px, calc(100vw - 32px));
    padding: 22px 20px 18px;
    border: 1px solid rgba(243, 233, 226, 0.16);
    border-radius: 18px;
    background: #0d1b17;
    color: var(--crema);
    box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.7);
  }
  dialog::backdrop { background: rgba(5, 11, 10, 0.72); }
  h2 {
    margin: 0 0 14px;
    font: 700 13px/1.3 ui-monospace, Consolas, monospace;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--oro);
  }
  label { display: block; margin-bottom: 6px; font-size: 13px; color: rgba(243, 233, 226, 0.75); }
  input {
    width: 100%;
    height: 46px;
    padding: 0 14px;
    border: 1px solid rgba(243, 233, 226, 0.25);
    border-radius: 12px;
    background: rgba(0, 0, 0, 0.35);
    color: var(--crema);
    font-size: 16px;
  }
  input:focus { outline: 2px solid var(--oro); outline-offset: 1px; border-color: transparent; }
  #error { margin: 10px 0 0; font-size: 13px; color: #ff9b8f; }
  .acciones { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
  .acciones button {
    min-height: 44px;
    padding: 0 18px;
    border-radius: 999px;
    font: 700 12px/1 ui-monospace, Consolas, monospace;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
  }
  #cancelar { border: 1px solid rgba(243, 233, 226, 0.25); background: none; color: var(--crema); }
  #entrar { border: 0; background: var(--oro); color: var(--tinta); }
  #entrar:disabled { opacity: 0.6; cursor: progress; }
  .acciones button:focus-visible { outline: 3px solid var(--oro); outline-offset: 2px; }
  .sacude { animation: sacude 0.35s ease; }
  @keyframes sacude { 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }
  @media (prefers-reduced-motion: reduce) { .sacude { animation: none; } }
</style>
</head>
<body>
<div class="fondo" aria-hidden="true"></div>
<header>
  <button class="logo" type="button" id="abrir" aria-label="Babuinos Inc">
    <img src="/cerrado/logo.webp" width="400" height="181" alt="Babuinos Inc">
  </button>
</header>
<main>
  <h1 class="sr">404 · Not Found</h1>
  <figure class="cartel">
    <picture>
      <source media="(max-width: 640px)" srcset="/cerrado/404-movil.webp" width="900" height="878">
      <img src="/cerrado/404.webp" width="1536" height="1024" alt="404 Not Found pintado en grafiti sobre un computador, en una calle con selva">
    </picture>
  </figure>
  <p class="nota">Error 404 · Página no encontrada</p>
</main>

<dialog id="acceso" aria-labelledby="t-acceso">
  <form id="formulario" method="post" action="/api/acceso">
    <h2 id="t-acceso">Acceso privado</h2>
    <label for="clave">Clave</label>
    <input id="clave" name="clave" type="password" autocomplete="current-password" required>
    <p id="error" role="alert" hidden>Clave incorrecta.</p>
    <div class="acciones">
      <button type="button" id="cancelar">Cancelar</button>
      <button type="submit" id="entrar">Entrar</button>
    </div>
  </form>
</dialog>

<script>
(function () {
  // La tienda vieja que guardó el service worker no debe seguir saliendo sin conexión.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
  }
  if (window.caches) {
    caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); }).catch(function () {});
  }

  var dialogo = document.getElementById("acceso");
  var formulario = document.getElementById("formulario");
  var clave = document.getElementById("clave");
  var error = document.getElementById("error");
  var entrar = document.getElementById("entrar");

  document.getElementById("abrir").addEventListener("click", function () {
    error.hidden = true;
    dialogo.showModal();
    clave.focus();
  });
  document.getElementById("cancelar").addEventListener("click", function () { dialogo.close(); });
  dialogo.addEventListener("click", function (e) { if (e.target === dialogo) dialogo.close(); });

  formulario.addEventListener("submit", function (e) {
    e.preventDefault();
    entrar.disabled = true;
    entrar.textContent = "Entrando…";
    error.hidden = true;
    fetch("/api/acceso", { method: "POST", body: new FormData(formulario), credentials: "same-origin" })
      .then(function (r) {
        // Con la cookie puesta, la misma dirección ya muestra la página de verdad.
        if (r.ok) { location.reload(); return; }
        error.textContent = "Clave incorrecta.";
        error.hidden = false;
        clave.select();
        formulario.classList.remove("sacude");
        void formulario.offsetWidth;
        formulario.classList.add("sacude");
      })
      .catch(function () {
        error.textContent = "No hay conexión. Intenta de nuevo.";
        error.hidden = false;
      })
      .finally(function () {
        entrar.disabled = false;
        entrar.textContent = "Entrar";
      });
  });
})();
</script>
</body>
</html>`;
