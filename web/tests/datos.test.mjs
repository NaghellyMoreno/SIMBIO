import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { crearFuenteLocal, escenarios } from '../datos.mjs';

const esquema = readFileSync(new URL('../../supabase/esquema.sql', import.meta.url), 'utf8');
const instante = Date.parse('2026-11-22T02:30:00Z');
const fuente = (escenario) => crearFuenteLocal({ escenario, ahora: () => instante, demoraMs: 0 });

function verificarFila(tabla, fila) {
  const bloque = esquema.split(`create table if not exists public.${tabla} (\n`)[1].split('\n);')[0];
  const columnas = new Map(
    [...bloque.matchAll(/^\s+(\w+) (?: *)(text|timestamptz|boolean|bigint|integer|real)\b([^\n]*)/gm)]
      .map(([, campo, tipo, restricciones]) => [campo, { tipo, restricciones }]),
  );
  assert.ok(columnas.size > 0);
  for (const [campo, valor] of Object.entries(fila)) {
    const columna = columnas.get(campo);
    assert.ok(columna, `${tabla}.${campo} no figura en SQL`);
    if (valor == null) {
      assert.doesNotMatch(columna.restricciones, /not null|primary key/);
      continue;
    }
    const verificadores = {
      text: (dato) => typeof dato === 'string',
      timestamptz: (dato) => typeof dato === 'string' && Number.isFinite(Date.parse(dato)),
      boolean: (dato) => typeof dato === 'boolean',
      bigint: Number.isInteger,
      integer: Number.isInteger,
      real: Number.isFinite,
    };
    assert.ok(verificadores[columna.tipo](valor), `Tipo de ${tabla}.${campo}`);
  }
  for (const [campo, { restricciones }] of columnas) {
    if (/^(?!.*default).*not null|primary key/.test(restricciones)) {
      assert.ok(fila[campo] != null, `Campo requerido ${tabla}.${campo}`);
    }
  }
}

test('las proyecciones de los escenarios siguen tipos, nulabilidad y FK del SQL', async () => {
  for (const { id } of escenarios) {
    if (id === 'error' || id === 'desconectado') continue;
    const snapshot = await fuente(id).getSnapshot();
    for (const fila of [snapshot.loteActivo, snapshot.ultimoCerrado]) {
      if (fila) verificarFila('lotes', fila);
    }
    if (snapshot.lectura) {
      verificarFila('lecturas', snapshot.lectura);
      assert.equal(snapshot.lectura.lote_id, snapshot.loteActivo.id, id);
    }
  }
});

test('selecciona filas por fecha, desempates y pertenencia al lote activo', async () => {
  const local = fuente('varios-activos');
  const esperados = ['000002', '000003', '000006', '000004', '000005'];
  for (const sufijo of esperados) {
    const { loteActivo, lectura } = await local.getSnapshot();
    assert.ok(loteActivo.id.endsWith(sufijo), loteActivo.id);
    if (lectura) assert.equal(lectura.lote_id, loteActivo.id);
    if (loteActivo.inicio === null) {
      local.publicarLectura();
      assert.equal((await local.getSnapshot()).lectura.t_lote_s, 0);
    }
    local.cerrarLote();
  }
  assert.equal((await local.getSnapshot()).loteActivo, null);

  assert.ok((await fuente('sin-activo').getSnapshot()).ultimoCerrado.id.endsWith('000001'));
  assert.equal((await fuente('cierre-sin-fecha').getSnapshot()).ultimoCerrado.fin, null);
  assert.equal((await fuente('sin-lecturas').getSnapshot()).lectura, null);
  assert.equal((await fuente('sin-filas').getSnapshot()).lectura, null);
  assert.deepEqual(await fuente('vacio').getSnapshot(), { loteActivo: null, ultimoCerrado: null, lectura: null });
});

test('nulos, ceros, banderas, máscaras y capturas están disponibles para la UI', async () => {
  const normal = (await fuente('activo').getSnapshot()).lectura;
  assert.equal(normal.gas_indice, 0);
  assert.equal(normal.valvula_melaza, null);
  const alternos = (await fuente('actuadores').getSnapshot()).lectura;
  assert.deepEqual(
    [alternos.bomba_aire, alternos.calentador, alternos.valvula_melaza, alternos.aire_min_acum, alternos.dosis_acum, alternos.humedad_ambiente],
    [false, null, true, 0, 0, null],
  );
  for (const [id, alarma] of [['activo', 0], ['aviso', 64], ['critico', 33], ['mixto', 97],
    ['alarma-desconocida', 32768], ['sin-alarmas-informadas', null]]) {
    assert.equal((await fuente(id).getSnapshot()).lectura.alarmas, alarma);
  }
  const atrasado = await fuente('atrasado').getSnapshot();
  assert.equal(atrasado.loteActivo.inicio_estimado, true);
  assert.equal(atrasado.lectura.ts_estimada, true);
  assert.equal(instante - Date.parse(atrasado.lectura.ts), 301_000);
  assert.equal(instante - Date.parse(atrasado.lectura.recibido_en), 0);
  assert.equal(instante - Date.parse((await fuente('limite').getSnapshot()).lectura.ts), 300_000);
  assert.equal((await fuente('captura-nula').getSnapshot()).lectura.ts, null);
  assert.ok(Date.parse((await fuente('captura-futura').getSnapshot()).lectura.ts) > instante);
});

test('notifica novedades, recupera por consulta y conserva la lectura de mayor t_lote_s', async () => {
  const local = fuente('activo');
  let consultas = 0;
  const liberar = local.subscribe(() => consultas++);
  const anterior = await local.getSnapshot();
  local.publicarLectura();
  const nueva = await local.getSnapshot();
  assert.equal(nueva.lectura.ph, 6.1);
  assert.ok(nueva.lectura.t_lote_s > anterior.lectura.t_lote_s);
  local.reenviarLectura();
  assert.deepEqual(await local.getSnapshot(), nueva);
  local.cambiarConexion(false);
  await assert.rejects(local.getSnapshot(), { code: 'offline' });
  local.iniciarLote();
  local.cambiarConexion(true);
  const reconectado = await local.getSnapshot();
  assert.notEqual(reconectado.loteActivo.id, anterior.loteActivo.id);
  assert.equal(reconectado.lectura, null);
  local.simularError(true);
  await assert.rejects(local.getSnapshot(), { code: 'query' });
  local.simularError(false);
  local.publicarLectura();
  assert.equal((await local.getSnapshot()).lectura.t_lote_s, 0);
  const avisosAntes = consultas;
  liberar();
  local.cerrarLote();
  assert.equal(consultas, avisosAntes);
  const cierre = await local.getSnapshot();
  assert.equal(cierre.loteActivo, null);
  assert.equal(cierre.lectura, null);
  // El reloj congelado deja los dos fines iguales. creado_en selecciona el lote nuevo.
  assert.equal(cierre.ultimoCerrado.id, reconectado.loteActivo.id);
});
