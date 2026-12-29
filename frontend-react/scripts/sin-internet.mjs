import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const SIN_LISTA = 'const ARCHIVOS = []'

/** Escribe sw.js con la lista de lo que se acaba de compilar, que es lo que el navegador deja guardado. */
export default function sinInternet() {
  return {
    name: 'sin-internet',
    apply: (_, { command, isSsrBuild }) => command === 'build' && !isSsrBuild,
    async writeBundle({ dir }, archivos) {
      const lista = Object.keys(archivos).filter((archivo) => /\.(js|css|woff2)$/.test(archivo)).map((archivo) => `/${archivo}`)
      const codigo = await readFile(new URL('../src/sw.js', import.meta.url), 'utf8')
      if (!codigo.includes(SIN_LISTA)) throw new Error(`src/sw.js ya no tiene ${SIN_LISTA}`)
      await writeFile(join(dir, 'sw.js'), codigo.replace(SIN_LISTA, () => `const ARCHIVOS = ${JSON.stringify(lista.sort())}`))
    },
  }
}
