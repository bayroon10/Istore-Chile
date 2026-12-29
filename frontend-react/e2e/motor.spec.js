import { test, expect } from '@playwright/test'
import { consultarFecha } from '../src/lib/santi/calculos.js'
import { responderAlInstante, responderConSetup, responderLocal } from '../src/lib/santi/local.js'
import { montoEnFrase } from '../src/lib/montos.js'
import { armarSetup } from '../src/lib/setups.js'
import catalogo from '../src/data/catalogo.json' with { type: 'json' }
import fichas from '../src/data/fichas.json' with { type: 'json' }

// Lo que Santi responde por su cuenta, sin navegador ni red. Cada fila: pregunta, lo que debe decir y los productos que muestra.
const RESPUESTAS = [
  ['¿Qué notebook me sirve para programar y editar video?', /para programar y editar video/, ['acer-swift', 'macbook-pro', 'framework']],
  ['un mouse por menos de 100 mil', /hasta \$100\.000/, ['logitech-mx-master']],
  ['un teclado por 50 mil', /Con \$50\.000 no alcanza/, ['keychron']],
  ['monitor 4k para diseñar', /para diseñar/, ['benq', 'lg-ultragear']],
  ['¿qué tarjeta de video me conviene para jugar en 4k?', /para jugar/, ['nvidia-geforce-rtx-4090']],
  ['necesito un notebook liviano para la u hasta 1,5 millones', /para estudiar hasta \$1\.500\.000/, ['microsoft-surface', 'lg-gram', 'macbook-air']],
  ['un notebook oled', /Yo miraría estos/, ['acer-swift']],
  ['un teclado mecánico', /Yo miraría estos/, ['keychron', 'das-keyboard']],
  ['cual es el notebook mas barato', /del más económico al más caro/, ['acer-swift', 'framework', 'lg-gram']],
  ['¿qué hay en oferta?', /17 % menos/, ['samsung-990', 'sony', 'ergotron']],
  ['¿Sony WH-1000XM5 me sirve para jugar?', /Para jugar no es lo suyo/, ['beyerdynamic', 'logitech-g-pro-x-2', 'sony']],
  ['¿cuánto pesa el macbook air?', /1,51 kg/, ['macbook-air']],
  ['¿el xps tiene hdmi?', /no menciona HDMI/, ['dell-xps']],
  ['¿La 4090 funciona con la Seasonic?', /van bien juntos/, ['nvidia-geforce-rtx-4090', 'seasonic']],
  ['¿el ryzen es compatible con la maximus z790?', /No los juntes/, ['amd-ryzen', 'asus-rog-maximus']],
  ['¿Qué disipador le sirve al i9?', /Intel Core i9/, ['noctua']],
  ['el macbook air en 12 cuotas', /\$125\.000 al mes/, ['macbook-air']],
  ['¿qué es un SSD?', /guarda tus archivos en chips/, []],
  ['¿intel o amd?', /Los dos son buenos/, []],
  ['¿qué es mejor, oled o ips?', /negros perfectos/, []],
  ['¿cómo hago un pedido?', /Añadir a la bolsa/, []],
  ['¿cómo se paga?', /modo de prueba/, []],
  ['¿cómo dejo una opinión del Sony?', /Opina quien compró el producto aquí/, []],
  ['¿las reseñas son reales?', /las compras son de prueba|esas compras son de prueba/, []],
  ['¿qué opinas del Sony?', /cuesta \$299\.990/, ['sony']],
  ['olvidé mi contraseña', /toca «¿Olvidaste tu contraseña\?»/, []],
  ['¿quién hizo esta página?', /portafolio de \*\*Bayroon10\*\*/, []],
  ['¿se puede ver el panel de administración?', /sin cuenta y con datos inventados/, []],
  ['¿cómo creo una clave segura?', /larga y distinta/, []],
  ['¿tienen parlantes?', /No encontré «parlantes»/, []],
  ['¿tienen la ps5 de Sony?', /No encontré/, []],
  ['quiero un regalo para mi mamá', /qué le gusta hacer/, []],
]

for (const [pregunta, texto, productos] of RESPUESTAS) {
  test(`sin IA: ${pregunta}`, async () => {
    const respuesta = await responderLocal(pregunta)
    expect(respuesta.texto).toMatch(texto)
    const slugs = respuesta.productos ?? []
    expect(slugs.length).toBeGreaterThanOrEqual(productos.length)
    if (productos.length === 0) expect(slugs).toEqual([])
    productos.forEach((inicio, i) => expect(slugs[i]).toContain(inicio))
  })
}

test('lo que se puede calcular se responde al instante y sin error', () => {
  const ahora = (pregunta) => responderAlInstante(pregunta)?.texto
  expect(ahora('¿cuánto es 19% de 250000?')).toContain('47.500')
  expect(ahora('(12 + 8) x 3')).toContain('60')
  expect(ahora('300 mil con 15% de descuento')).toContain('255.000')
  expect(ahora('¿cuánto es 1 TB en GB?')).toMatch(/1\.0(00|24)/)
  expect(ahora('1,51 kg a libras')).toContain('**3,33 libras**')
  expect(ahora('¿un monitor de 27 pulgadas a cuántos cm equivale?')).toContain('**68,58 centímetros**')
  expect(ahora('30 grados en fahrenheit')).toContain('**86 °F**')
  expect(ahora('un teclado mecánico')).toBeFalsy()
  expect(ahora('¿qué hora es?')).toMatch(/Son las \*\*\d{2}:\d{2}\*\*/)
})

test('no saca cuentas con un modelo, una cantidad ni un horario', () => {
  for (const pregunta of [
    '¿a qué hora abren?', '¿hasta qué hora atienden?', '¿qué hora llega mi pedido?',
    '¿cuánto sale la RTX 4090 en 12 cuotas?', 'la 9070 en 6 cuotas', '20% de descuento en la 4070', '¿la 4090 tiene IVA incluido?',
    'un 10% de descuento en 2 teclados', '¿hay 50% en 3 productos?',
  ]) expect(responderAlInstante(pregunta), pregunta).toBeFalsy()
})

test('cuenta los días que faltan con el calendario de Chile', () => {
  const falta = (para, ahora) => consultarFecha(`¿cuánto falta para ${para}?`, new Date(ahora))
  expect(falta('navidad', '2026-12-23T15:00:00Z')).toBe('Faltan **2 días** para Navidad.')
  // En UTC ya es 25, pero en Chile todavía es la noche del 24.
  expect(falta('navidad', '2026-12-25T02:00:00Z')).toBe('Falta **1 día** para Navidad.')
  expect(falta('navidad', '2026-12-25T15:00:00Z')).toBe('¡Hoy es Navidad!')
  expect(falta('año nuevo', '2026-12-31T15:00:00Z')).toBe('Falta **1 día** para Año Nuevo.')
  expect(falta('el 5 de marzo', '2027-03-05T15:00:00Z')).toBe('¡Hoy es el 5 de marzo!')
  expect(consultarFecha('¿cuándo es navidad?', new Date('2027-12-20T15:00:00Z'))).toBe('Faltan **5 días** para Navidad.')
  expect(falta('el 18', '2027-09-10T15:00:00Z')).toBe('Faltan **8 días** para Fiestas Patrias.')
  expect(falta('el 18 de enero', '2027-01-10T15:00:00Z')).toBe('Faltan **8 días** para el 18 de enero.')
  // El 29 de febrero que viene es el de 2028.
  expect(falta('el 29 de febrero', '2027-02-28T15:00:00Z')).toBe('Faltan **366 días** para el 29 de febrero.')
  expect(falta('el 30 de febrero', '2027-02-28T15:00:00Z')).toBe('Esa fecha no existe: febrero no tiene 30 días.')
})

test('dice cada dato de cada ficha cuando se lo preguntan', async () => {
  for (const { slug, name } of catalogo) {
    for (const [titulo, valor] of fichas[slug].specs) {
      const pregunta = `¿qué ${titulo.toLowerCase()} tiene ${name}?`
      expect((await responderLocal(pregunta)).texto, pregunta).toContain(valor)
    }
  }
})

test('entiende la plata como la escribe cada uno', () => {
  const casos = {
    1_500_000: ['1,5 millones', 'un palo y medio', '1 millón 500', '$1.500.000', '1500000', '1,500,000', '1 500 000'],
    300_000: ['300 lucas', '300 mil', '300k', '300.000.-', '300,000', '300 000'],
  }
  for (const [monto, formas] of Object.entries(casos)) for (const forma of formas) expect(montoEnFrase(`tengo ${forma} para un monitor`), forma).toBe(Number(monto))
  for (const frase of ['pesa 1,512 kg', 'la 4070,4090', 'un monitor 4K']) expect(montoEnFrase(frase), frase).toBeNull()
})

test('un setup se ajusta conversando y se suelta al hablar de otra cosa', () => {
  const setup = (...frases) => responderConSetup(frases.at(-1), frases.slice(0, -1))
  const lleva = (...frases) => setup(...frases).setup.productos.join(' ')

  // El uso, el monto y lo que sobra pueden venir en frases distintas.
  expect(setup('ármame un setup', '900 lucas').texto).toContain('¿Para qué lo usarías?')
  expect(setup('ármame un setup', '900 lucas', 'gamer').texto).toMatch(/setup gamer con 3 productos .*Te sobran/)
  expect(setup('setup gamer con 1 millón', '¿y para trabajar?').texto).toMatch(/setup para trabajar .*Te sobran/)
  expect(setup('setup gamer con 1 millón', 'gracias', '¿y con 2 millones?').texto).toContain('setup gamer con 4 productos')

  expect(lleva('setup gamer con 2 millones')).toContain('ultragear')
  expect(lleva('setup gamer con 2 millones, ya tengo monitor')).not.toMatch(/ultragear|odyssey/)
  expect(lleva('setup gamer con 2 millones', '¿cuántas pulgadas tiene el monitor?', '¿y sin el monitor?')).not.toMatch(/ultragear|odyssey/)
  expect(lleva('setup gamer con 2 millones', '¿y sin el monitor?', 'ya tengo teclado')).not.toMatch(/ultragear|odyssey|keychron|das-keyboard/)
  // «Un PC gamer» es el computador, y para jugar no puede faltar la tarjeta de video.
  expect(lleva('ármame un PC gamer con 3 millones')).toMatch(/intel-core.*maximus.*radeon/)
  expect(setup('¿me armas un PC gamer con 2 millones?').texto).toMatch(/no alcanza .* No incluye el gabinete/)

  // Si no alcanza, muestra con qué partiría.
  expect(setup('setup para streaming con 400 mil')).toMatchObject({ texto: expect.stringContaining('no alcanza'), setup: { total: 409_980 } })

  expect(setup('setup gamer con 1 millón', 'busco un notebook para la u', 'tengo 1.400.000')).toBeFalsy()
  expect(setup('setup gamer con 1 millón', 'tengo 200 mil para unos audífonos')).toBeFalsy()
  expect(setup('setup gamer con 1 millón', '¿me sirve para jugar?')).toBeFalsy()
  for (const pregunta of ['¿el setup de la foto es real?', '¿cómo subo una foto de mi setup?', 'un pack de limpieza']) expect(setup(pregunta), pregunta).toBeFalsy()
})

test('un setup lleva los productos que se nombran', async () => {
  const setup = (...frases) => responderConSetup(frases.at(-1), frases.slice(0, -1))
  const lleva = (...frases) => setup(...frases).setup.productos.join(' ')

  expect(lleva('ármame un PC con la 4090')).toContain('rtx-4090')
  expect(setup('ármame un PC con la 4090 y 3 millones').texto).toMatch(/no alcanza .* con \*\*NVIDIA GeForce RTX 4090\*\*/)
  expect(lleva('setup gamer con el Odyssey y 2 millones')).toContain('odyssey')
  // La tarjeta de video va en un computador, no entre el mouse y el teclado.
  expect(lleva('setup gamer con 5 millones', '¿y con la 4090?')).toMatch(/rtx-4090.*intel-core/)
  // Lo último que se dice manda.
  expect(lleva('ármame un PC con la 4090 y 5 millones', 'cambia la 4090 por la 4070')).toMatch(/^(?!.*4090).*4070/)
  expect(lleva('setup gamer con el Odyssey y 3 millones', 'saca el Odyssey')).not.toContain('odyssey')

  // Si algo no puede ir, dice por qué.
  expect(setup('ármame un PC con Ryzen').texto).toContain('No puse **AMD Ryzen 9 7950X** con **ASUS ROG Maximus Z790**: la placa es LGA1700')
  expect(lleva('ármame un PC con Ryzen')).toContain('intel-core')
  expect(lleva('setup para trabajar con el BenQ y 3 millones')).toMatch(/^(?!.*ergotron).*benq/)

  // Preguntar no es pedir.
  for (const pregunta of ['¿ustedes arman computadores?', '¿es difícil armar un PC?', 'voy a armar un PC, ¿sirve la 4070 con el i9?']) expect(setup(pregunta), pregunta).toBeFalsy()
  for (const pregunta of ['¿con la 4090 puedo jugar en 4K?', 'agrega la 4090 a la bolsa']) expect(setup('ármame un PC con 4 millones', pregunta), pregunta).toBeFalsy()
  expect((await responderLocal('¿ustedes arman computadores?')).texto).toContain('No hay servicio de armado')
})

test('si se agota una pieza que no puede faltar, no arma un PC cojo', () => {
  const agotar = (cuales) => catalogo.filter(({ slug }) => cuales.test(slug)).forEach((p) => { p.guardado ??= p.stock; p.stock = 0 })
  try {
    agotar(/geforce|radeon/)
    expect(responderConSetup('ármame un PC gamer con 3 millones', [])).toBeFalsy()
    expect(armarSetup('pc', 3_000_000).setup.productos).toHaveLength(6)
    agotar(/seasonic/)
    expect(armarSetup('pc', 3_000_000)).toEqual({ text: 'Ahora no queda stock para armarlo completo.' })
  } finally {
    catalogo.forEach((p) => { if ('guardado' in p) { p.stock = p.guardado; delete p.guardado } })
  }
})

test('entiende a qué se refiere una pregunta que sigue a otra', async () => {
  const seguir = async (pregunta, contexto) => (await responderLocal(pregunta, contexto)).texto
  expect(await seguir('¿y el más caro?', { anteriores: ['busco un mouse'], slug: 'logitech-mx-master-3s-logi1' })).toContain('Razer DeathAdder V3 Pro')
  expect(await seguir('¿y para jugar?', { anteriores: ['un notebook para estudiar'] })).toContain('ASUS ROG Zephyrus G16')
  expect(await seguir('¿y con 250 mil?', { anteriores: ['audífonos para viajar'] })).toContain('hasta $250.000')
  expect(await seguir('¿cuánto pesa?', { slug: 'sony-wh-1000xm5-sony1' })).toContain('250 g')
  expect(await seguir('¿qué cambia con los bose?', { slug: 'sony-wh-1000xm5-sony1' })).toContain('$100.000 más')
  // Otra cosa distinta no se confunde con el producto anterior.
  expect(await seguir('busco un teclado', { slug: 'sony-wh-1000xm5-sony1' })).toContain('Keychron')
})
