const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  const server = spawn('python3', ['-m', 'http.server', '8936', '--bind', '127.0.0.1'], { stdio: 'ignore' });
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN });
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.goto('http://127.0.0.1:8936/web/?fuente=local&escenario=historial-alarmas');
    await page.getByText('25 eventos en el historial.').waitFor();
    assert.equal(await page.locator('#eventos-del-historial li').count(), 25);
    assert.match(await page.locator('#eventos-del-historial li').first().innerText(), /Tiempo del lote: 0 s/);
    await page.getByRole('button', { name: 'Cargar más' }).click();
    await page.getByText('50 eventos en el historial.').waitFor();
    await page.getByRole('button', { name: 'Cargar más' }).click();
    await page.getByText('52 eventos en el historial.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Cargar más' }).count(), 0);
    assert.match(await page.locator('#eventos-del-historial li').last().innerText(), /codigo_nuevo[\s\S]*No disponible/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await page.getByLabel('ID del lote').fill('MM-INEXISTENTE');
    await page.getByRole('button', { name: 'Buscar lote' }).click();
    await page.getByText('No se encontró un lote con ese ID.').waitFor();
    assert.equal(await page.locator('#eventos-del-historial li').count(), 0);
    await page.getByRole('button', { name: 'Usar lote automático' }).click();
    await page.getByText('25 eventos en el historial.').waitFor();
    await page.locator('summary').first().click();
    await page.getByRole('button', { name: 'Desconectar fuente' }).click();
    await page.getByRole('button', { name: 'Actualizar historial' }).click();
    await page.getByText('Sin conexión con el historial. Se muestran eventos anteriores.').waitFor();
    await page.getByRole('button', { name: 'Reconectar fuente' }).click();
    await page.getByRole('button', { name: 'Actualizar historial' }).click();
    await page.getByText('25 eventos en el historial.').waitFor();
    assert.deepEqual(errores, []);
    console.log('PASA: 25/50/52 filas, tiempo 0, evento desconocido, 360 px, búsqueda, cambio de lote y recuperación.');
  } finally {
    await browser?.close();
    server.kill();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
