
/* =========================================
   MakeCode Year 7 — menú y banner de GIF / video
   ========================================= */
 
/* ====== Menú en celular ====== */
const botonMenu = document.querySelector(".menu-toggle");
const nav = document.getElementById("nav");
 
if (botonMenu && nav) {
  botonMenu.addEventListener("click", () => {
    const abierto = nav.classList.toggle("open");
    botonMenu.setAttribute("aria-expanded", abierto);
  });
}
 
/* ====== Banner ======
   Cada slide puede ser un GIF (<img>) o un video (<video>).
   Arranca desde el principio al aparecer y pasa al siguiente
   cuando termina, aunque duren distinto. */
document.querySelectorAll(".banner").forEach(iniciarBanner);
 
function iniciarBanner(banner) {
  const slides = [...banner.querySelectorAll(".banner-slide")];
  const puntos = banner.querySelector(".banner-puntos");
  const progreso = banner.querySelector(".banner-progreso");
  const DURACION_POR_DEFECTO = Number(banner.dataset.duracion) || 5;
 
  let actual = -1;
  let temporizador = null;
 
  // Prepara cada slide: marca la imagen principal y crea la copia difuminada de atrás
  const items = slides.map((slide) => {
    const media = slide.querySelector("img, video");
    media.classList.add("banner-media");
 
    const fondo = media.cloneNode();
    fondo.classList.replace("banner-media", "banner-fondo");
    fondo.setAttribute("aria-hidden", "true");
    if (fondo.tagName === "IMG") fondo.alt = "";
    slide.prepend(fondo);
 
    const esVideo = media.tagName === "VIDEO";
    if (esVideo) {
      for (const v of [media, fondo]) {
        v.muted = true;          // sin sonido: así el navegador deja reproducirlo solo
        v.playsInline = true;    // en iPhone no abre pantalla completa
        v.loop = false;
        v.preload = "auto";
      }
    }
 
    const item = {
      slide, media, fondo, esVideo,
      src: media.getAttribute("src"),
      duracion: Number(media.dataset.duracion) || null,
      blob: null,
    };
 
    if (esVideo) {
      media.addEventListener("ended", () => {
        if (items[actual] === item) mostrar(actual + 1);
      });
    }
    return item;
  });
 
  /* ---- GIF: medir la duración y poder reiniciarlo ---- */
 
  // Suma el retardo de cada cuadro del GIF
  function medirGif(buffer) {
    const b = new Uint8Array(buffer);
    let total = 0;
    for (let i = 0; i < b.length - 8; i++) {
      if (b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 0x04 && b[i + 7] === 0x00) {
        let retardo = b[i + 4] | (b[i + 5] << 8); // centésimas de segundo
        if (retardo < 2) retardo = 10;           // así lo interpretan los navegadores
        total += retardo;
      }
    }
    return total > 0 ? total / 100 : null;
  }
 
  // Descarga el GIF una vez. Con doble clic (file://) esto falla
  // y se usa data-duracion o la duración por defecto.
  async function preparar(item) {
    if (item.esVideo) return;
    try {
      const resp = await fetch(item.src);
      if (!resp.ok) throw new Error(resp.status);
      const buffer = await resp.arrayBuffer();
      item.blob = new Blob([buffer], { type: "image/gif" });
      if (!item.duracion) item.duracion = medirGif(buffer);
    } catch (e) {
      /* se sigue con la URL directa */
    }
  }
 
  // Vuelve a cargar el GIF (y su copia) para que empiecen desde el primer cuadro
  function reiniciarGif(item) {
    if (item.urlTemporal) URL.revokeObjectURL(item.urlTemporal);
    let url;
    if (item.blob) {
      url = item.urlTemporal = URL.createObjectURL(item.blob);
    } else {
      url = item.src + (item.src.includes("?") ? "&" : "?") + "r=" + Date.now();
    }
    item.media.src = url;
    item.fondo.src = url;
  }
 
  /* ---- barra de progreso ---- */
  function animarProgreso(segundos) {
    if (!progreso) return;
    progreso.style.transition = "none";
    progreso.style.width = "0";
    void progreso.offsetWidth; // fuerza al navegador a aplicar el 0 antes de animar
    if (segundos) {
      progreso.style.transition = `width ${segundos}s linear`;
      progreso.style.width = "100%";
    }
  }
 
  /* ---- mostrar un slide ---- */
  function mostrar(i) {
    const anterior = items[actual];
    if (anterior) {
      anterior.slide.classList.remove("activo");
      if (anterior.esVideo) { anterior.media.pause(); anterior.fondo.pause(); }
    }
 
    actual = (i + items.length) % items.length;
    const item = items[actual];
    item.slide.classList.add("activo");
    items.forEach((it, k) => it.slide.setAttribute("aria-hidden", k !== actual));
    [...puntos.children].forEach((p, k) => p.setAttribute("aria-current", k === actual));
    clearTimeout(temporizador);
 
    if (item.esVideo) {
      const seguridad = () => {
        // si el video no puede reproducirse, pasa al siguiente igual
        animarProgreso(DURACION_POR_DEFECTO);
        temporizador = setTimeout(() => mostrar(actual + 1), DURACION_POR_DEFECTO * 1000);
      };
      for (const v of [item.media, item.fondo]) v.currentTime = 0;
      item.media.play().catch(seguridad);
      item.fondo.play().catch(() => {});
 
      const d = item.media.duration;
      if (Number.isFinite(d) && d > 0) {
        animarProgreso(d);
      } else {
        animarProgreso(0);
        item.media.addEventListener("loadedmetadata", () => {
          if (items[actual] === item) animarProgreso(item.media.duration);
        }, { once: true });
      }
    } else {
      reiniciarGif(item);
      const segundos = item.duracion || DURACION_POR_DEFECTO;
      animarProgreso(segundos);
      temporizador = setTimeout(() => mostrar(actual + 1), segundos * 1000);
    }
  }
 
  /* ---- controles ---- */
  items.forEach((_, i) => {
    const punto = document.createElement("button");
    punto.setAttribute("aria-label", `Ir al slide ${i + 1}`);
    punto.addEventListener("click", () => mostrar(i));
    puntos.appendChild(punto);
  });
  banner.querySelector(".anterior").addEventListener("click", () => mostrar(actual - 1));
  banner.querySelector(".siguiente").addEventListener("click", () => mostrar(actual + 1));
 
  // Arranca con el primero; los demás se preparan mientras tanto
  (async () => {
    await preparar(items[0]);
    mostrar(0);
    items.slice(1).forEach(preparar);
  })();
}
 

