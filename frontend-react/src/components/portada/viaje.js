import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { crearPintor } from './pintor';
import { TOMAS, VERTICAL } from './tomas';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const ADENTRO = 0.6; // Desde esta parte del recorrido ya se está dentro de la micro.
const PARADA = 0.86; // Hasta dónde lleva el botón «Súbete».
const ORILLA = 8; // Los carteles de precio no se acercan más que esto al borde de la pantalla.

/** Las fotos que usa el pintor. La de afuera es la misma que la página ya bajó. */
const urlsDe = (vertical, ancho, yaBajada) => {
  const forma = vertical ? 'v' : 'h';
  const medida = vertical ? (ancho > 720 ? 1080 : 720) : (ancho > 1280 ? 1920 : 1280);
  return {
    fuera: yaBajada || `/calle/micro-${forma}-${medida}.webp`,
    dentro: `/calle/adentro-${forma}-${medida}.webp`,
    fueraFondo: `/calle/micro-${forma}-fondo.webp`,
    dentroFondo: `/calle/adentro-${forma}-fondo.webp`,
  };
};

/**
 * Conecta el desplazamiento de la página con el viaje de la cámara: se acerca a la micro, cruza el parabrisas
 * y queda adentro. Devuelve `subir()` y `terminar()`. Rechaza la promesa si el equipo no puede con WebGL.
 */
export async function iniciarViaje(raiz, { alEntrar }) {
  const escena = raiz.querySelector('.escena');
  const lienzo = raiz.querySelector('canvas');
  const frente = raiz.querySelector('[data-capa="frente"]');
  const puestos = [...raiz.querySelectorAll('[data-puesto]')].map((nodo) => ({ nodo, cartel: nodo.firstElementChild, ancho: 0, corrida: 0 }));
  const vertical = window.matchMedia(VERTICAL).matches;
  const toma = TOMAS[vertical ? 'vertical' : 'horizontal'];
  const pintor = await crearPintor(lienzo, toma, urlsDe(vertical, escena.clientWidth * Math.min(window.devicePixelRatio, 1.5), raiz.querySelector('.lamina > img')?.currentSrc));

  const camara = { avance: 0, adentro: -0.22, vidrio: 0, corte: toma.corte, x: 0, y: 0, frente: 1 };
  let medida = { ancho: 0, alto: 0, anchoFoto: 0, altoFoto: 0 };
  let pendiente = true;
  let entro = false;

  const medir = () => {
    const ancho = escena.clientWidth;
    const alto = escena.clientHeight;
    medida = { ancho, alto, ...pintor.medir(ancho, alto) };
    puestos.forEach((puesto) => { puesto.ancho = puesto.cartel.offsetWidth; });
    pendiente = true;
  };

  // Punto de la foto → pixeles de la escena.
  const enEscena = ([x, y]) => [
    x * medida.anchoFoto + (medida.ancho - medida.anchoFoto) / 2,
    y * medida.altoFoto + (medida.alto - medida.altoFoto) * camara.corte,
  ];

  const pintar = () => {
    if (!pendiente) return;
    pendiente = false;
    pintor.dibujar(camara);

    // Los letreros van pegados al frente de la micro, así que crecen con ella.
    const escala = 1 / (1 - camara.avance);
    const [fx, fy] = enEscena(toma.fuga);
    frente.style.transformOrigin = `${fx}px ${fy}px`;
    frente.style.transform = `translate(${-camara.x * escala * medida.anchoFoto}px, ${-camara.y * escala * medida.altoFoto}px) scale(${escala})`;
    frente.style.opacity = camara.frente;
    frente.style.visibility = camara.frente < 0.01 ? 'hidden' : 'visible';

    puestos.forEach((puesto, i) => {
      const { x, y, w, ancla = 0.5 } = toma.productos[i];
      const [gx, gy] = toma.fugaAdentro;
      const zoom = 1 / (1 - camara.adentro * w);
      const [px, py] = enEscena([gx + (x - gx - camara.x * w) * zoom, gy + (y - gy - camara.y * w) * zoom]);
      puesto.nodo.style.transform = `translate(${px}px, ${py}px)`;
      const izquierda = px - ancla * puesto.ancho;
      const corrida = Math.round(gsap.utils.clamp(ORILLA, medida.ancho - ORILLA - puesto.ancho, izquierda) - izquierda);
      if (corrida !== puesto.corrida) {
        puesto.corrida = corrida;
        puesto.nodo.style.setProperty('--corrida', `${corrida}px`);
      }
    });
  };

  const avisar = (progreso) => {
    const adentro = progreso > ADENTRO;
    if (adentro !== entro) {
      entro = adentro;
      alEntrar(adentro);
    }
  };

  medir();
  pintar();
  lienzo.style.opacity = 1;

  let recorrido;
  const contexto = gsap.context(() => {
    const ensuciar = () => { pendiente = true; };
    recorrido = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate() {
        ensuciar();
        avisar(this.progress());
      },
      scrollTrigger: { trigger: raiz, start: () => `top top+=${parseFloat(getComputedStyle(escena).top)}`, end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
    })
      .to(camara, { avance: 0.8, duration: 0.6, ease: 'sine.in' }, 0)
      .to(camara, { vidrio: 1, duration: 0.34 }, 0.08)
      .to(camara, { adentro: 0, duration: 0.36, ease: 'sine.out' }, 0.12)
      .to(camara, { frente: 0, duration: 0.09 }, 0.29)
      // Ya adentro, la cámara baja la vista hacia los asientos.
      .to(camara, { corte: toma.corteAdentro, duration: 0.36, ease: 'sine.inOut' }, 0.44)
      .to(camara, { adentro: 0.14, duration: 0.48, ease: 'sine.inOut' }, 0.52);

    if (window.matchMedia('(hover: hover)').matches) {
      const x = gsap.quickTo(camara, 'x', { duration: 0.9, ease: 'power3', onUpdate: ensuciar });
      const y = gsap.quickTo(camara, 'y', { duration: 0.9, ease: 'power3', onUpdate: ensuciar });
      const mover = (evento) => {
        if (evento.pointerType !== 'mouse') return;
        x((evento.clientX / medida.ancho - 0.5) * 0.045);
        y((evento.clientY / medida.alto - 0.5) * 0.03);
      };
      raiz.addEventListener('pointermove', mover);
      return () => raiz.removeEventListener('pointermove', mover);
    }
    return undefined;
  }, raiz);

  gsap.ticker.add(pintar);
  const observador = new ResizeObserver(medir);
  observador.observe(escena);
  puestos.forEach(({ cartel }) => observador.observe(cartel)); // Su ancho cambia al llegar la letra.

  let traslado = null;
  const soltarTraslado = () => traslado?.kill();
  ['wheel', 'touchstart', 'keydown'].forEach((tipo) => window.addEventListener(tipo, soltarTraslado, { passive: true }));

  return {
    /** Lleva la página hasta el interior, como si la micro avanzara sola. */
    subir() {
      // Recién creado todavía no sabe dónde empieza ni dónde termina.
      if (!recorrido.scrollTrigger.end) recorrido.scrollTrigger.refresh();
      const { start, end } = recorrido.scrollTrigger;
      const destino = start + (end - start) * PARADA;
      const punto = { y: window.scrollY };
      soltarTraslado();
      traslado = gsap.to(punto, { y: destino, duration: 3, ease: 'power1.inOut', onUpdate: () => window.scrollTo(0, punto.y) });
    },
    terminar() {
      soltarTraslado();
      ['wheel', 'touchstart', 'keydown'].forEach((tipo) => window.removeEventListener(tipo, soltarTraslado));
      observador.disconnect();
      gsap.ticker.remove(pintar);
      contexto.revert();
      pintor.soltar();
    },
  };
}
