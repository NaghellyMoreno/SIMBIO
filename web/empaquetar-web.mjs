import { copyFile, mkdir, writeFile } from 'node:fs/promises';

const salida = '.vercel/web-public';
const archivos = [
  'index.html', 'panel.css', 'panel.mjs', 'datos.mjs', 'estado.mjs',
  'historial-alarmas.mjs', 'presentacion.mjs', 'supabase.mjs', 'acceso-equipo.mjs',
];
const marca = 'diseno/marca';
const icono = `${marca}/simbio_icono_app.png`;
const url = process.env.SIMBIO_WEB_SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
const clave = process.env.SIMBIO_WEB_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

const acceso = process.env.SIMBIO_WEB_ACCESS?.trim() || 'clasico';

if (!['clasico', 'equipo'].includes(acceso)) {
  throw new Error('SIMBIO_WEB_ACCESS debe ser clasico o equipo.');
}
function esClavePublica(valor) {
  if (valor.startsWith('sb_publishable_')) return true;
  if (!valor.startsWith('eyJ')) return false;
  try {
    return JSON.parse(Buffer.from(valor.split('.')[1], 'base64url')).role === 'anon';
  } catch {
    return false;
  }
}

if (clave && !esClavePublica(clave)) {
  throw new Error('Usa únicamente la clave publishable o anon de Supabase para el panel.');
}
if (acceso === 'equipo' && (!/^https:\/\/[^/]+$/.test(url) || !clave)) {
  throw new Error('El acceso de equipo requiere la URL HTTPS y una clave pública de Supabase.');
}

if (Boolean(url) !== Boolean(clave)) {
  throw new Error('Configura las dos variables SIMBIO_WEB_SUPABASE o deja ambas vacías para el modo de demostración.');
}

await mkdir(`${salida}/${marca}`, { recursive: true });
await Promise.all([
  ...archivos.map(archivo => copyFile(archivo, `${salida}/${archivo}`)),
  copyFile(`../${icono}`, `${salida}/${icono}`),
  writeFile(`${salida}/config.mjs`, `export const supabase = ${JSON.stringify({ url, clave, acceso })};\n`),
]);
