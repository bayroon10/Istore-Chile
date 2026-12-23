import copia from '../../data/catalogo.json' with { type: 'json' };
import { normalizar, productosNombrados } from '../catalogo.js';

// Reconoce en una pregunta de qué producto, uso o dato se está hablando. Todos los patrones
// trabajan sobre texto sin tildes y en minúsculas.

/** Texto sin tildes ni signos, para comparar con los patrones. */
export const limpiar = (texto) => normalizar(texto).replace(/[¿?¡!,;:«»()]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();

/** Cómo llama la gente a cada producto. */
const APODOS = [
  ['macbook-pro-16-m3-max-macbook1', /mac ?book(?! air)|m3 max/],
  ['macbook-air-15-m2-macbook2', /mac ?book(?! pro)/],
  ['dell-xps-15-oled-dell1', /\bxps\b|\bdell\b/],
  ['asus-rog-zephyrus-g16-asus1', /zephyrus|\bg16\b/],
  ['lenovo-thinkpad-x1-carbon-lenovo1', /think ?pad|x1 carbon|\blenovo\b/],
  ['hp-spectre-x360-14-hp1', /spectre|\bx360\b|\bhp\b/],
  ['microsoft-surface-laptop-5-surface1', /\bsurface\b/],
  ['razer-blade-15-advanced-razer1', /\bblade\b(?! runner)/],
  ['acer-swift-x-16-oled-acer1', /\bswift x\b|\b(el|del) swift\b|\bacer\b/],
  ['samsung-galaxy-book3-ultra-samsung1', /galaxy book|\bbook ?3\b/],
  ['lg-gram-17-2024-lg1', /\bgram\b/],
  ['framework-laptop-16-amd-framework1', /framework (laptop|16)\b|\b(el|la|del|ese) framework( (es|me|sirve|tiene|trae|cuesta|pesa|vs|o|y)\b|$)/],
  ['nvidia-geforce-rtx-4090-nvidia1', /\b4090\b/],
  ['nvidia-geforce-rtx-4070-ti-nvidia2', /\b4070\b/],
  ['amd-radeon-rx-7900-xtx-amd2', /\b7900\b|\bradeon\b/],
  ['amd-ryzen-9-7950x-amd1', /\b7950x?\b|\bryzen\b/],
  ['intel-core-i9-14900k-intel1', /\b14900k?\b|\bi9\b/],
  ['samsung-990-pro-2tb-nvme-samsung2', /\b990\b/],
  ['wd-black-sn850x-4tb-wd1', /\bsn850x?\b|\bwd black\b|western digital/],
  ['corsair-vengeance-ddr5-64gb-corsair1', /vengeance|\bcorsair\b/],
  ['gskill-trident-z5-rgb-32gb-gskill1', /\btrident\b|\bg\.? ?skill\b/],
  ['asus-rog-maximus-z790-asus2', /\bmaximus\b|\bz790\b/],
  ['seasonic-prime-tx-1000w-seasonic1', /\bseasonic\b|prime tx/],
  ['noctua-nh-d15-chromax-noctua1', /\bnoctua\b|nh-?d15|chromax/],
  ['lg-ultragear-27-4k-144hz-lg2', /ultra ?gear/],
  ['logitech-mx-master-3s-logi1', /mx ?master/],
  ['keychron-q3-pro-qmk-keyc1', /\bkeychron\b|\bq3 pro\b/],
  ['samsung-odyssey-g9-49-curved-samsung3', /\bodyssey\b|\bg9\b/],
  ['razer-deathadder-v3-pro-razer2', /death ?adder/],
  ['elgato-stream-deck-xl-elgato1', /stream ?deck/],
  ['benq-pd3220u-32-4k-benq1', /\bbenq\b|pd3220u?/],
  ['logitech-g-pro-x-superlight-2-logi2', /super ?light/],
  ['das-keyboard-6-pro-das1', /\bdas keyboard\b/],
  ['elgato-facecam-pro-4k-elgato2', /\bfacecam\b/],
  ['wacom-intuos-pro-large-wacom1', /\bwacom\b|\bintuos\b/],
  ['ergotron-lx-dual-monitor-arm-ergotron1', /\bergotron\b/],
  ['sony-wh-1000xm5-sony1', /^(?!.*(play ?station|\bps\d)).*\bsony\b|xm5\b/],
  ['apple-airpods-pro-2-apple1', /air ?pods/],
  ['sennheiser-momentum-4-senn1', /sennheiser|\bmomentum\b/],
  ['shure-mv7-usbxlr-mic-shure1', /\bshure\b|\bmv7\b/],
  ['beyerdynamic-dt-900-pro-x-beyer1', /beyerdynamic|\bdt ?900\b/],
  ['focusrite-scarlett-2i2-4th-gen-focus1', /focusrite|scarlett|\b2i2\b/],
  ['bose-quietcomfort-ultra-bose1', /\bbose\b|quiet ?comfort/],
  ['rode-wireless-go-ii-rode1', /wireless go|\brode\b/],
  ['audio-technica-ath-m50xbt2-at1', /audio[- ]?technica|\bm50x?/],
  ['samsung-galaxy-buds3-pro-samsung4', /galaxy buds|\bbuds ?3\b/],
  ['logitech-g-pro-x-2-headset-logi3', /\bpro x 2\b/],
  ['elgato-wave3-plus-elgato3', /\bwave ?3\b/],
];

/** Productos que nombra una pregunta, por su nombre completo o su apodo, en el orden en que aparecen. */
export function nombrados(pregunta, maximo = 3) {
  const texto = limpiar(pregunta);
  const lugares = new Map();
  productosNombrados(pregunta, maximo).forEach((p) => lugares.set(p.slug, normalizar(pregunta).indexOf(normalizar(p.name))));
  APODOS.forEach(([slug, apodo]) => {
    const lugar = texto.search(apodo);
    if (lugar >= 0 && !lugares.has(slug)) lugares.set(slug, lugar);
  });
  return [...lugares]
    .sort((a, b) => a[1] - b[1])
    .map(([slug]) => copia.find((p) => p.slug === slug))
    .filter(Boolean)
    .slice(0, maximo);
}

const USOS_EN_FRASE = [
  ['streaming', /stream(?! ?deck)|twitch|transmitir|en vivo|crear contenido|youtuber/],
  ['podcast', /podcast|entrevista|locucion/],
  ['gamer', /gamer|gaming|jugar|jueg|fortnite|valorant|minecraft|counter/],
  ['programar', /program(?!a\b)|codigo|desarrollo web|desarrollador|compilar/],
  ['video', /\bvideos?\b|premiere|davinci|capcut/],
  ['3d', /\b3d\b|\brender|blender|autocad|arquitectura/],
  ['ia', /\bia\b|inteligencia artificial|machine learning|modelos de lenguaje/],
  ['musica', /musica|mezclar|producir|cantar|guitarra|grabar (mi )?voz/],
  ['diseno', /disen|dibuj|ilustra|photoshop|figma|fotografia/],
  ['estudiar', /estudi|universidad|colegio|clases|apuntes|la u\b/],
  ['oficina', /oficina|trabaj(?!ar (en|con) (3d|video|musica|ia))|reunion|planilla|excel|la pega/],
  ['viajar', /viaj|\bavion|en metro|el metro|\bla micro\b|las micros|\bbus\b/],
  ['deporte', /deport|gimnasio|\bgym\b|correr(?! (modelos|programas|juegos|un|el|la)\b)|trotar|entrenar/],
];

/** Usos que menciona una frase, con los nombres de las fichas. */
export function usosEnFrase(pregunta) {
  const texto = limpiar(pregunta).replace(/tarjetas? de video/g, ' ');
  return USOS_EN_FRASE.filter(([, patron]) => patron.test(texto)).map(([uso]) => uso);
}
