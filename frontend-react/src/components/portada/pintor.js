// Dibuja la portada en WebGL 2. Cada foto trae su mapa de profundidad: al mover la cámara, lo cercano
// se desplaza más que lo lejano. El parabrisas es una ventana desde la foto de afuera hacia la de adentro.

const VERTICES = `#version 300 es
in vec2 a;
out vec2 v;
void main() {
  v = vec2(a.x * .5 + .5, .5 - a.y * .5);
  gl_Position = vec4(a, 0., 1.);
}`;

const FRAGMENTOS = `#version 300 es
precision highp float;
in vec2 v;
out vec4 color;
uniform sampler2D uFuera, uDentro, uFueraFondo, uDentroFondo;
uniform vec2 uEscala, uDesfase, uFuga, uFugaAdentro, uCamara, uEsquinas[4];
uniform float uAvance, uAvanceAdentro, uVidrio, uRazon, uRadio, uPixel;

// Cercanía de un punto de la foto: 1 es el frente de la micro y 0 el horizonte.
float cercania(sampler2D fondo, vec2 uv) {
  return min(textureLod(fondo, clamp(uv, 0., 1.), 0.).r / .882, 1.1);
}

// Recorre el rayo desde lo más cercano hasta chocar con la superficie de la foto.
vec2 buscar(sampler2D fondo, vec2 uv, vec2 fuga, float avance) {
  vec2 rumbo = uCamara - (uv - fuga) * avance;
  float paso = 1.1 / 40., w = 1.1;
  for (int i = 0; i < 40; i++) {
    if (cercania(fondo, uv + rumbo * w) >= w) break;
    w -= paso;
  }
  float dentro = max(w, 0.), fuera = w + paso;
  for (int i = 0; i < 5; i++) {
    float medio = (dentro + fuera) * .5;
    if (cercania(fondo, uv + rumbo * medio) >= medio) dentro = medio; else fuera = medio;
  }
  return uv + rumbo * dentro;
}

// Distancia con signo al parabrisas (negativa adentro), con las esquinas redondeadas.
float parabrisas(vec2 p) {
  p.x *= uRazon;
  float d = 1e5, s = 1.;
  for (int i = 0, j = 3; i < 4; j = i, i++) {
    vec2 a = uEsquinas[i], b = uEsquinas[j];
    vec2 e = b - a, w = p - a;
    vec2 q = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    d = min(d, dot(q, q));
    bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d) - uRadio;
}

void main() {
  vec2 p = v * uEscala + uDesfase;
  vec2 frente = p + uCamara - (p - uFuga) * uAvance;
  float borde = parabrisas(frente) / (1. - uAvance);
  float ventana = 1. - smoothstep(-uPixel, uPixel, borde);

  // El interior aparece con un reflejo que cruza el vidrio en diagonal.
  float diagonal = (frente.x - .15) / .7 * .75 + (frente.y - .25) * .5;
  float corte = uVidrio * 1.5 - .25;
  float visto = ventana * smoothstep(diagonal - .12, diagonal + .12, corte);
  float brillo = ventana * exp(-pow((corte - diagonal) * 7., 2.)) * .38 * step(.001, uVidrio) * step(uVidrio, .999);

  vec3 c = vec3(0.);
  if (visto < .999) c = texture(uFuera, buscar(uFueraFondo, p, uFuga, uAvance)).rgb;
  if (visto > .001) c = mix(c, texture(uDentro, buscar(uDentroFondo, p, uFugaAdentro, uAvanceAdentro)).rgb, visto);
  color = vec4(c + brillo * vec3(1., .97, .88), 1.);
}`;

const POR_SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;

function compilar(gl, tipo, codigo) {
  const pieza = gl.createShader(tipo);
  gl.shaderSource(pieza, codigo);
  gl.compileShader(pieza);
  if (!gl.getShaderParameter(pieza, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(pieza));
  return pieza;
}

/** Una foto lista para la tarjeta gráfica. Se prepara aparte, porque entregar la imagen directo trababa el celular. */
async function cargarFoto(url) {
  // La de afuera ya se bajó para mostrar la página: con force-cache se usa esa misma.
  const respuesta = await fetch(url, { cache: 'force-cache' });
  if (!respuesta.ok) throw new Error(`No se pudo bajar ${url}`);
  return createImageBitmap(await respuesta.blob());
}

/**
 * Prepara el lienzo y devuelve `dibujar(camara)`. Falla si el equipo no tiene WebGL 2 por hardware,
 * porque por software se vería a saltos: en ese caso la portada queda con las fotos fijas.
 */
export async function crearPintor(lienzo, toma, urls) {
  const gl = lienzo.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('Sin WebGL 2');
  const datos = gl.getExtension('WEBGL_debug_renderer_info');
  const equipo = gl.getParameter(datos ? datos.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  if (POR_SOFTWARE.test(equipo)) throw new Error('WebGL por software');

  const fotos = await Promise.all([urls.fuera, urls.dentro, urls.fueraFondo, urls.dentroFondo].map(cargarFoto));

  const programa = gl.createProgram();
  gl.attachShader(programa, compilar(gl, gl.VERTEX_SHADER, VERTICES));
  gl.attachShader(programa, compilar(gl, gl.FRAGMENT_SHADER, FRAGMENTOS));
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programa));
  gl.useProgram(programa);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(programa, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

  ['uFuera', 'uDentro', 'uFueraFondo', 'uDentroFondo'].forEach((nombre, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fotos[i]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(programa, nombre), i);
    fotos[i].close();
  });

  const u = (nombre) => gl.getUniformLocation(programa, nombre);
  const { razon, radio } = toma;
  // Las esquinas se meten el radio hacia adentro; el redondeo lo devuelve.
  const signos = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const esquinas = toma.parabrisas.flatMap(([x, y], i) => [x * razon + signos[i][0] * radio, y + signos[i][1] * radio]);
  gl.uniform2fv(u('uEsquinas'), esquinas);
  gl.uniform1f(u('uRadio'), radio);
  gl.uniform1f(u('uRazon'), razon);
  gl.uniform2fv(u('uFuga'), toma.fuga);
  gl.uniform2fv(u('uFugaAdentro'), toma.fugaAdentro);
  const lugar = Object.fromEntries(['uEscala', 'uDesfase', 'uCamara', 'uAvance', 'uAvanceAdentro', 'uVidrio', 'uPixel'].map((n) => [n, u(n)]));

  let sobra = [0, 0];

  const medir = (ancho, alto) => {
    const densidad = Math.min(window.devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(ancho * densidad);
    lienzo.height = Math.round(alto * densidad);
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    // Misma regla que .lamina en CSS: la foto cubre la escena y el sobrante vertical se corta según `corte`.
    const anchoFoto = Math.max(ancho, alto * razon);
    const altoFoto = anchoFoto / razon;
    gl.uniform2f(lugar.uEscala, ancho / anchoFoto, alto / altoFoto);
    sobra = [1 - ancho / anchoFoto, 1 - alto / altoFoto];
    gl.uniform1f(lugar.uPixel, 1 / (altoFoto * densidad));
    return { anchoFoto, altoFoto };
  };

  const dibujar = ({ avance, adentro, vidrio, corte, x, y }) => {
    gl.uniform2f(lugar.uDesfase, sobra[0] / 2, sobra[1] * corte);
    gl.uniform2f(lugar.uCamara, x, y);
    gl.uniform1f(lugar.uAvance, avance);
    gl.uniform1f(lugar.uAvanceAdentro, adentro);
    gl.uniform1f(lugar.uVidrio, vidrio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const soltar = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { medir, dibujar, soltar };
}
