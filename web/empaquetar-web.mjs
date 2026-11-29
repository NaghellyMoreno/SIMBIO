import { copyFile, mkdir, writeFile } from 'node:fs/promises';

const salida = '.vercel/web-public';
const archivos = [
  'index.html', 'panel.css', 'panel.mjs', 'datos.mjs', 'estado.mjs',
  'historial-alarmas.mjs', 'presentacion.mjs', 'supabase.mjs',
];
const marca = 'diseno/marca';
const icono = `${marca}/simbio_icono_app.png`;
const url = process.env.SIMBIO_WEB_SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
const clave = process.env.SIMBIO_WEB_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

if (Boolean(url) !== Boolean(clave)) {
  throw new Error('Configura las dos variables SIMBIO_WEB_SUPABASE o deja ambas vacías para el modo de demostración.');
}

await mkdir(`${salida}/${marca}`, { recursive: true });
await Promise.all([
  ...archivos.map(archivo => copyFile(archivo, `${salida}/${archivo}`)),
  copyFile(`../${icono}`, `${salida}/${icono}`),
  writeFile(`${salida}/config.mjs`, `export const supabase = ${JSON.stringify({ url, clave })};\n`),
]);
