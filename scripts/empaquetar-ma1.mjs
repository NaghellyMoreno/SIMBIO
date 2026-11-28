import { copyFile, mkdir, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'

const salida = '.vercel/ma1-public'
const app = 'web/telegram'

await rm(salida, { recursive: true, force: true })
await mkdir(join(salida, app), { recursive: true })
for (const entrada of await readdir(app, { withFileTypes: true })) {
  if (!entrada.isFile() || !/^[\w-]+\.(?:html|css|mjs)$/.test(entrada.name) ||
      /(?:fixture|simulad|test|config|demo)/i.test(entrada.name)) continue
  await copyFile(join(app, entrada.name), join(salida, app, entrada.name))
}
for (const dependencia of ['estado.mjs', 'presentacion.mjs', 'panel.css']) {
  await copyFile(join('web', dependencia), join(salida, 'web', dependencia))
}
