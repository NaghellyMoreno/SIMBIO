// Servidor de prueba que imita la API REST de Supabase (PostgREST) para las
// tablas de supabase/esquema.sql: filtros eq, order con nullslast, limit,
// upsert con on_conflict y Prefer, UNIQUE, llave foránea de lecturas y la
// vista ultima_lectura. Solo para pruebas locales: guarda todo en memoria.
// Opcionalmente sirve los archivos del repositorio y un web/config.mjs que
// apunta a sí mismo, para probar el panel en un navegador sin tocar archivos.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const unicos = { lotes: ['id'], lecturas: ['lote_id', 't_lote_s'], eventos: ['uid_evento'] };
const tipos = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

export function crearPostgrestFalso({ clave = 'sb_publishable_prueba_0123456789', raiz = null, intervaloMs = null } = {}) {
  const tablas = { lotes: [], lecturas: [], eventos: [] };
  let secuencia = 0;
  const peticiones = [];

  const ahora = () => new Date().toISOString();
  const clavePara = (tabla, fila) => unicos[tabla].map((c) => fila[c]).join('|');

  function ultimaLectura() {
    const porLote = new Map();
    for (const fila of tablas.lecturas) {
      const actual = porLote.get(fila.lote_id);
      if (!actual || fila.t_lote_s > actual.t_lote_s) porLote.set(fila.lote_id, fila);
    }
    return [...porLote.values()];
  }

  function comparar(orden) {
    const criterios = orden.split(',').map((parte) => {
      const [col, ...mods] = parte.split('.');
      return { col, desc: mods.includes('desc'), nullsFirst: mods.includes('nullsfirst') || (mods.includes('desc') && !mods.includes('nullslast')) };
    });
    return (a, b) => {
      for (const { col, desc, nullsFirst } of criterios) {
        const x = a[col];
        const y = b[col];
        if (x == null && y == null) continue;
        if (x == null) return nullsFirst ? -1 : 1;
        if (y == null) return nullsFirst ? 1 : -1;
        const r = x < y ? -1 : x > y ? 1 : 0;
        if (r) return desc ? -r : r;
      }
      return 0;
    };
  }

  function leer(recurso, parametros) {
    let filas = recurso === 'ultima_lectura' ? ultimaLectura() : tablas[recurso];
    if (!filas) return [404, { message: `relation "public.${recurso}" does not exist` }];
    for (const [campo, valor] of parametros) {
      if (['select', 'order', 'limit'].includes(campo)) continue;
      if (!valor.startsWith('eq.')) return [400, { message: `operador no soportado: ${valor}` }];
      filas = filas.filter((fila) => String(fila[campo]) === valor.slice(3));
    }
    if (parametros.get('order')) filas = [...filas].sort(comparar(parametros.get('order')));
    if (parametros.get('limit')) filas = filas.slice(0, Number(parametros.get('limit')));
    return [200, filas.map((fila) => ({ ...fila }))];
  }

  function escribir(tabla, cuerpo, prefer, conflicto) {
    if (!tablas[tabla]) return [404, { message: `relation "public.${tabla}" does not exist` }];
    if (conflicto && conflicto !== unicos[tabla].join(',')) return [400, { message: 'on_conflict sin restricción UNIQUE' }];
    const filas = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    for (const fila of filas) {
      if (tabla === 'lecturas' && !tablas.lotes.some((l) => l.id === fila.lote_id)) {
        return [409, { code: '23503', message: 'insert or update on table "lecturas" violates foreign key constraint' }];
      }
      if (tabla === 'lotes' && !fila.id) return [400, { code: '23502', message: 'null value in column "id"' }];
      const existente = tablas[tabla].find((f) => clavePara(tabla, f) === clavePara(tabla, fila));
      if (existente) {
        if (prefer.includes('merge-duplicates')) Object.assign(existente, fila);
        else if (!prefer.includes('ignore-duplicates')) return [409, { code: '23505', message: 'duplicate key value' }];
        continue;
      }
      const nueva = { ...fila };
      if (tabla === 'lotes') Object.assign(nueva, { proceso: 'Activación líquida de MM', creado_en: ahora(), ...fila });
      else Object.assign(nueva, { id: ++secuencia, recibido_en: ahora() });
      tablas[tabla].push(nueva);
    }
    return [201, null];
  }

  async function servirArchivo(ruta, res, base) {
    if (ruta === '/web/config.mjs') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      const extra = intervaloMs ? `, intervaloMs: ${Number(intervaloMs)}` : '';
      res.end(`export const supabase = { url: ${JSON.stringify(base)}, clave: ${JSON.stringify(clave)}${extra} };\n`);
      return;
    }
    const archivo = normalize(join(raiz, decodeURIComponent(ruta.endsWith('/') ? `${ruta}index.html` : ruta)));
    if (!archivo.startsWith(normalize(raiz))) { res.writeHead(403).end(); return; }
    try {
      const datos = await readFile(archivo);
      res.writeHead(200, { 'Content-Type': tipos[extname(archivo)] ?? 'application/octet-stream' });
      res.end(datos);
    } catch {
      res.writeHead(404).end();
    }
  }

  const servidor = createServer(async (req, res) => {
    const direccion = new URL(req.url, 'http://localhost');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'apikey, authorization, content-type, prefer, accept');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (!direccion.pathname.startsWith('/rest/v1/')) {
      if (raiz) await servirArchivo(direccion.pathname, res, `http://${req.headers.host}`);
      else res.writeHead(404).end();
      return;
    }
    const recurso = direccion.pathname.slice('/rest/v1/'.length);
    let cuerpo = '';
    for await (const trozo of req) cuerpo += trozo;
    peticiones.push({ metodo: req.method, recurso, parametros: Object.fromEntries(direccion.searchParams), encabezados: req.headers });
    const responder = ([estado, datos]) => {
      res.writeHead(estado, { 'Content-Type': 'application/json' });
      res.end(datos == null ? '' : JSON.stringify(datos));
    };
    if (req.headers.apikey !== clave) return responder([401, { message: 'Invalid API key' }]);
    if (req.method === 'GET') return responder(leer(recurso, direccion.searchParams));
    if (req.method === 'POST') {
      let json;
      try { json = JSON.parse(cuerpo); } catch { return responder([400, { message: 'JSON no válido' }]); }
      return responder(escribir(recurso, json, req.headers.prefer ?? '', direccion.searchParams.get('on_conflict')));
    }
    return responder([405, { message: 'método no permitido' }]);
  });

  return {
    clave,
    tablas,
    peticiones,
    iniciar: () => new Promise((listo) => servidor.listen(0, '127.0.0.1', () => listo(`http://127.0.0.1:${servidor.address().port}`))),
    detener: () => new Promise((listo) => { servidor.closeAllConnections?.(); servidor.close(listo); }),
  };
}
