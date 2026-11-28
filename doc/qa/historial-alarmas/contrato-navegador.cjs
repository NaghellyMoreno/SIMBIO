const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const origen = 'http://127.0.0.1:8938';
const clave = 'sb_publishable_fixture_historial';
const lote = (id, estado) => ({
  id, estado, inicio: '2026-11-28T03:30:00Z', fin: null, inicio_estimado: false,
});
const evento = (id, loteId, tiempo, tipo = 'aviso', detalle = 'gas_alto') => ({
  id_cursor: String(id), uid_evento: `fixture-${loteId}-${id}`, lote_id: loteId,
  t_lote_s: tiempo, tipo, detalle, ts: '2026-11-28T03:30:00Z', ts_estimada: true,
});
const serie = (n, id) => Array.from({ length: n }, (_, i) =>
  evento(9007199254740969n + BigInt(i), id, i < 26 ? 120 : null));
const ordenar = (a, b) =>
  (a.t_lote_s ?? Infinity) - (b.t_lote_s ?? Infinity)
  || (BigInt(a.id_cursor) < BigInt(b.id_cursor) ? -1 : 1);

async function ejecutar() {
  const servidor = spawn('python3', ['-m', 'http.server', '8938', '--bind', '127.0.0.1'], { stdio: 'ignore' });
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN });
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    page.setDefaultTimeout(5000);
    const lotes = [lote('A', 'activo'), lote('B', 'cerrado')];
    const datos = new Map([['A', []], ['B', []]]);
    const peticiones = [];
    let error = null;
    let espera = null;
    await page.route('**/web/config.mjs', (route) => route.fulfill({
      contentType: 'text/javascript',
      body: `export const supabase = { url: location.origin, clave: '${clave}', intervaloMs: 100 };`,
    }));
    await page.route('**/rest/v1/**', async (route) => {
      const solicitud = route.request();
      const { pathname, searchParams: q } = new URL(solicitud.url());
      assert.equal(solicitud.method(), 'GET');
      assert.equal(solicitud.headers().apikey, clave);
      if (pathname.endsWith('/lotes')) {
        const filtrados = lotes.filter((x) => q.has('id')
          ? x.id === q.get('id').slice(3) : x.estado === q.get('estado').slice(3));
        return route.fulfill({ json: filtrados.slice(0, 1) });
      }
      if (pathname.endsWith('/ultima_lectura')) {
        return route.fulfill({ json: [{
          lote_id: 'A', t_lote_s: 130, ts: new Date().toISOString(), alarmas: 1, semaforo: 2,
        }] });
      }
      const id = q.get('lote_id')?.slice(3);
      peticiones.push({ id, consulta: Object.fromEntries(q) });
      const interceptada = espera;
      if (interceptada?.id === id) {
        espera = null;
        interceptada.iniciada();
        await interceptada.liberada;
      }
      if (error && id === 'B') {
        if (error === 'offline') return route.abort('internetdisconnected');
        return route.fulfill({ status: 403, json: { message: 'Fixture HTTP' } });
      }
      let filas = [...new Map((datos.get(id) || []).map((fila) => [fila.uid_evento, fila])).values()]
        .filter((fila) => fila.lote_id === id && q.get('tipo').includes(fila.tipo)).sort(ordenar);
      if (q.has('or')) {
        const [, tiempo, cursor] = q.get('or').match(/t_lote_s\.gt\.(\d+).*id\.gt\.(-?\d+)/);
        filas = filas.filter((fila) => fila.t_lote_s === null || fila.t_lote_s > +tiempo
          || (fila.t_lote_s === +tiempo && BigInt(fila.id_cursor) > BigInt(cursor)));
      }
      if (q.has('id')) {
        filas = filas.filter((fila) => fila.t_lote_s === null && BigInt(fila.id_cursor) > BigInt(q.get('id').slice(3)));
      }
      return route.fulfill({ json: filas.slice(0, +q.get('limit')) });
    });

    const estado = (texto) => page.locator('#estado-del-historial').getByText(texto, { exact: true }).waitFor();
    const filas = page.locator('#eventos-del-historial li');
    const boton = (name) => page.getByRole('button', { name });
    const buscar = async (id) => {
      await page.getByLabel('ID del lote').fill(id);
      await boton('Buscar lote').click();
    };
    const actualizar = () => boton('Actualizar historial').click();
    const verificarCantidad = async (n) => {
      await estado(`${n} ${n === 1 ? 'evento' : 'eventos'} en el historial.`);
      assert.equal(await filas.count(), n);
    };
    await page.goto(origen + '/web/');
    await estado('Este lote no tiene alarmas registradas.');

    for (const n of [24, 25, 26]) {
      datos.set('A', serie(n, 'A'));
      await actualizar();
      await verificarCantidad(Math.min(n, 25));
      assert.equal(await boton('Cargar más').isVisible(), n > 25);
      if (n > 25) {
        await boton('Cargar más').focus();
        await page.keyboard.press('Enter');
        await verificarCantidad(26);
        assert.match(peticiones.at(-1).consulta.or, /id.gt.9007199254740993/);
      }
    }

    for (const id of ['A', 'B']) {
      datos.set(id, serie(26, id));
      if (id === 'B') await buscar('B'); else await actualizar();
      await verificarCantidad(25);
      await boton('Cargar más').click();
      await verificarCantidad(26);
      const tardio = evento(80, id, 0, 'alarma_resuelta', 'temp_alta');
      datos.set(id, [tardio, tardio, ...datos.get(id)]);
      await actualizar();
      await verificarCantidad(25);
      assert.equal(peticiones.at(-1).consulta.or, undefined);
      assert.match(await filas.first().innerText(), /Resuelta[\s\S]*2026-11-27[\s\S]*estimada[\s\S]*Tiempo del lote: 0 s/);
      await boton('Cargar más').click();
      await verificarCantidad(27);
      assert.equal(await filas.getByText('Resuelta', { exact: true }).count(), 1);
    }

    let iniciar;
    let liberar;
    const iniciada = new Promise((resolve) => { iniciar = resolve; });
    const liberada = new Promise((resolve) => { liberar = resolve; });
    espera = { id: 'A', iniciada: iniciar, liberada };
    await buscar('A');
    await iniciada;
    await estado('Cargando historial…');
    datos.set('B', [evento(1, 'B', 2, 'aviso', 'solo_B')]);
    await buscar('B');
    await verificarCantidad(1);
    const respuestaA = page.waitForResponse((r) => r.url().includes('lote_id=eq.A'));
    liberar();
    await respuestaA;
    await verificarCantidad(1);
    assert.match(await filas.first().innerText(), /solo_B/);
    for (const modo of ['offline', 'http']) {
      error = modo;
      await actualizar();
      await estado(modo === 'offline'
        ? 'Sin conexión con el historial. Se muestran eventos anteriores.'
        : 'Error al consultar el historial. Se muestran eventos anteriores.');
      assert.equal(await filas.count(), 1);
    }
    error = null;
    await actualizar();
    await verificarCantidad(1);

    datos.set('A', [evento(1, 'A', 0, 'alarma_resuelta', 'temp_alta'),
      evento(2, 'B', 1), { ...evento(3, 'A', 2), lote_id: null },
      evento(4, 'A', 3, 'dosis_melaza'), evento(5, 'A', 4, 'cierre_lote')]);
    const entrada = page.getByLabel('ID del lote');
    await entrada.fill('A');
    await entrada.focus();
    await page.keyboard.press('Tab');
    assert.equal(await boton('Buscar lote').evaluate((n) => n === document.activeElement), true);
    await page.keyboard.press('Enter');
    await verificarCantidad(1);
    assert.match(await page.locator('#alarmas .critical').innerText(), /Nivel bajo/);
    assert.match(await filas.first().innerText(), /Resuelta[\s\S]*Temperatura/);
    assert.equal(await page.locator('#alarmas').getByText('Resuelta', { exact: true }).count(), 0);
    assert.equal(await page.getByText('Índice cualitativo 0–100 · MQ-135', { exact: true }).isVisible(), true);

    await buscar('B');
    await verificarCantidad(1);
    lotes[0].estado = 'cerrado';
    lotes.unshift(lote('D', 'activo'));
    datos.set('D', [evento(6, 'D', 10, 'aviso', 'solo_D')]);
    await page.waitForFunction(() => document.querySelector('#snapshot').innerText.includes('\nD\n'));
    assert.match(await filas.first().innerText(), /solo_B/);
    await boton('Usar lote automático').click();
    await verificarCantidad(1);
    assert.match(await filas.first().innerText(), /solo_D/);
    lotes[0].estado = 'cerrado';
    await page.getByText('Lote cerrado · D', { exact: true }).waitFor();
    assert.match(await filas.first().innerText(), /solo_D/);

    await buscar('inexistente');
    await estado('No se encontró un lote con ese ID.');
    lotes.length = 0;
    await boton('Usar lote automático').click();
    await estado('No hay lotes para consultar.');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    console.log('PASA: HA-01 alarmas separadas, HA-02 cambio de lote, HA-03 filtro, HA-04 límites/cursor, HA-05 fecha y cero, HA-06 respuesta tardía/error, HA-07 vacíos, HA-08 teclado y GET, HA-09 actualización activo/cerrado.');
  } finally {
    await browser?.close();
    servidor.kill();
  }
}

ejecutar().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
