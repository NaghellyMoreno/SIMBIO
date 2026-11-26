// Prueba de punta a punta del panel web con Supabase simulado.
// ESP32 simulado -> API REST (PostgREST de prueba) -> panel en Chromium.
// Desde la raíz:  node doc/qa/panel-supabase/e2e.mjs
// Requiere Playwright para Node y Chromium (PLAYWRIGHT_MODULE / CHROMIUM_BIN opcionales).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { crearPostgrestFalso } from '../../../web/tests/postgrest-falso.mjs';
import { crearClienteDispositivo, lecturaSimulada, loteSimulado } from '../../../scripts/simular-esp32.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const raiz = fileURLToPath(new URL('../../../', import.meta.url));
const capturas = fileURLToPath(new URL('./', import.meta.url));

const falso = crearPostgrestFalso({ raiz, intervaloMs: 1000 });
const url = await falso.iniciar();
const esp32 = crearClienteDispositivo({ url, clave: falso.clave });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(5000);
const errores = [];
const solicitudes = [];
page.on('pageerror', (e) => errores.push(String(e)));
page.on('request', (r) => solicitudes.push([r.method(), new URL(r.url()).origin]));

let fallos = 0;
async function caso(id, fn) {
  try { await fn(); console.log(id, 'PASA'); } catch (e) { fallos++; console.log(id, 'FALLA', e.message); }
}
const texto = (t) => page.getByText(t, { exact: false }).first();

await page.goto(`${url}/web/`);

await caso('SB-01 modo Supabase sin controles de simulación', async () => {
  await texto('En vivo · Supabase').waitFor();
  assert.equal(await page.locator('.demo').count(), 0);
  await texto('Sin lote activo').waitFor();
  await texto('No hay lotes cerrados.').waitFor();
});

const inicio = Date.now() - 60_000;
const lote = loteSimulado(inicio);
await caso('SB-02 un lote nuevo aparece sin recargar', async () => {
  await esp32.lote(lote);
  await texto(lote.id).waitFor();
  await texto('Esperando la primera lectura').waitFor();
});

await caso('SB-03 lecturas en vivo con semáforo Normal', async () => {
  await esp32.lecturas([lecturaSimulada(lote, 55, Date.now() - 5000), lecturaSimulada(lote, 60, Date.now())]);
  await page.locator('.process.normal').waitFor();
  assert.match(await page.locator('[data-campo="ph"]').innerText(), /\d,\d{2}/);
  assert.match(await page.locator('[data-campo="t_lote_s"]').innerText(), /0 d 0 h 1 min/);
  await texto('Sin alarmas').waitFor();
  await page.screenshot({ path: `${capturas}escritorio.png`, fullPage: true });
});

await caso('SB-04 alarma crítica de nivel bajo', async () => {
  await esp32.lecturas([lecturaSimulada(lote, 65, Date.now(), { nivelBajo: true })]);
  await page.locator('.process.critical').waitFor();
  await texto('Nivel bajo: calentador bloqueado').waitFor();
});

await caso('SB-05 una lectura de hace más de 5 min muestra el aviso de atraso', async () => {
  await esp32.lecturas([lecturaSimulada(lote, 70, Date.now() - 400_000)]);
  await texto('Sin datos recientes: revise la conexión del prototipo').waitFor();
});

await caso('SB-06 vista móvil a 360 px sin desplazamiento horizontal', async () => {
  await page.setViewportSize({ width: 360, height: 800 });
  await esp32.lecturas([lecturaSimulada(lote, 75, Date.now())]);
  await page.locator('.process.normal').waitFor();
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(ancho <= 360, `scrollWidth ${ancho}`);
  await page.screenshot({ path: `${capturas}movil.png`, fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
});

await caso('SB-07 cierre del lote', async () => {
  await esp32.lote({ ...lote, estado: 'cerrado', fin: new Date().toISOString() });
  await texto('Último lote cerrado').waitFor();
  await texto(lote.id).waitFor();
});

await caso('SB-08 caída de la fuente conserva los datos anteriores', async () => {
  await falso.detener();
  await texto('Sin conexión con la fuente de datos. Se muestran datos anteriores.').waitFor({ timeout: 15000 });
  await page.locator('#reintentar').waitFor();
  await texto('Supabase · sin conexión').waitFor();
  await page.screenshot({ path: `${capturas}desconectado.png`, fullPage: true });
});

await caso('SB-09 el navegador solo lee y no sale del origen', async () => {
  assert.deepEqual(errores, []);
  assert.ok(solicitudes.every(([metodo]) => metodo === 'GET'), JSON.stringify(solicitudes.filter(([m]) => m !== 'GET')));
  assert.ok(solicitudes.every(([, origen]) => origen === url), 'solicitud a otro origen');
});

const local = crearPostgrestFalso({ raiz });
const urlLocal = await local.iniciar();
await caso('SB-10 ?fuente=local conserva el modo de datos de prueba', async () => {
  await page.goto(`${urlLocal}/web/?fuente=local`);
  await page.locator('.demo').waitFor();
  await texto('Datos de prueba').waitFor();
  await texto('MM-20261121-000002').waitFor();
});
await local.detener();
await browser.close();
console.log(fallos ? `${fallos} caso(s) fallaron` : 'Todos los casos pasan');
process.exit(fallos ? 1 : 0);
