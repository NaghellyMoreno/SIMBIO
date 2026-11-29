import assert from 'node:assert/strict';
import test from 'node:test';

import { crearAccesoEquipo } from '../acceso-equipo.mjs';
import { crearFuenteSupabase } from '../supabase.mjs';

const url = 'https://simbio.example';
const clave = 'sb_publishable_clave_publica_de_prueba';
const tokenSesion = 'jwt-sesion-de-prueba';

test('mantiene separados el token de sesión y la clave pública en Auth, RPC y PostgREST', async () => {
  const peticiones = [];
  const pedir = async (direccion, opciones) => {
    peticiones.push({ direccion, ...opciones });
    if (direccion.includes('/auth/')) {
      return Response.json({ access_token: tokenSesion, expires_in: 3_600, refresh_token: 'descartado' });
    }
    if (direccion.includes('/rpc/')) return Response.json(true);
    return Response.json([]);
  };
  const auth = crearAccesoEquipo({ url, clave }, pedir);
  const sesion = await auth.iniciar('equipo@example.test', 'secreto');
  assert.deepEqual(Object.keys(sesion), ['tokenSesion', 'vence']);
  assert.equal(await auth.verificar(sesion), true);
  const fuente = crearFuenteSupabase({ url, clave, ...sesion, fetch: pedir });
  await fuente.getSnapshot();
  assert.equal(peticiones[0].method, 'POST');
  assert.equal(peticiones[0].headers.Authorization, undefined);
  assert.equal(peticiones[1].direccion, url + '/rest/v1/rpc/web_puede_leer');
  assert.equal(peticiones[1].method, 'POST');
  for (const { headers } of peticiones.slice(1)) assert.equal(headers.Authorization, `Bearer ${tokenSesion}`);
  for (const { headers } of peticiones) assert.equal(headers.apikey, clave);
});

test('distingue revocación, indisponibilidad y vencimiento de sesión', async () => {
  const sesion = { tokenSesion, vence: Date.now() + 60_000 };
  const respuestas = [Response.json(false), new Response(null, { status: 503 }), new Response(null, { status: 401 })];
  const auth = crearAccesoEquipo({ url, clave }, async () => respuestas.shift());
  assert.equal(await auth.verificar(sesion), false);
  await assert.rejects(auth.verificar(sesion), { code: 'query' });
  await assert.rejects(auth.verificar(sesion), { code: 'sesion' });
  await assert.rejects(auth.verificar({ ...sesion, vence: 0 }), { code: 'sesion' });
});
