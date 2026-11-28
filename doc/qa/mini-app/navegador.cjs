const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    const root = path.resolve(__dirname, '../../../.vercel/ma1-public');
    let estado = 'aprobado';
    let lectura = { ph: 0, temp_liquido_c: null };
    let estadoHttp = 200;
    let usarSdk = false;
    const trafico = [];
    const errores = [];
    page.on('pageerror', error => errores.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.hostname === 'telegram.org') {
        const sdk = "window.Telegram={WebApp:{initData:'fixture',colorScheme:'light',ready(){},onEvent(_,cb){window.cambiarTema=()=>{this.colorScheme='dark';cb()}}}}";
        return route.fulfill({ contentType: 'application/javascript', body: usarSdk ? sdk : '' });
      }
      if (url.pathname.startsWith('/api/telegram/')) {
        trafico.push([request.method(), url.pathname]);
        if (url.pathname.endsWith('/session')) return route.fulfill({ json: { token: 'fixture', expiresAt: new Date(Date.now() + 120000).toISOString() } });
        if (url.pathname.endsWith('/registration')) return route.fulfill({ json: { estado } });
        return route.fulfill({
          status: estadoHttp,
          json: { loteActivo: { id: 'MM-prueba' }, lectura, ultimoCerrado: null },
        });
      }
      return route.fulfill({ path: path.join(root, url.pathname) });
    });
    const app = 'http://ma1.test/web/telegram/index.html';
    await page.goto(app);
    await page.getByText('Abre este panel desde el menú').waitFor();
    assert.equal(trafico.length, 0);

    usarSdk = true;
    lectura = null;
    await page.reload();
    await page.getByText('Esperando la primera lectura').waitFor();
    lectura = { ph: 0, semaforo: 'rojo' };
    await page.getByText('0,00', { exact: false }).waitFor();
    assert(await page.getByText('No disponible', { exact: true }).count());
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await page.evaluate(() => window.cambiarTema());
    assert.equal(await page.locator('html').getAttribute('data-tema'), 'oscuro');
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));

    estadoHttp = 503;
    await page.getByText('Mostrando datos anteriores.', { exact: false }).waitFor();
    assert(await page.getByText('MM-prueba').count());
    estadoHttp = 200;
    await page.getByText('Mostrando datos anteriores.', { exact: false }).waitFor({ state: 'hidden' });
    estado = 'suspendido';
    await page.getByText('Tu acceso está suspendido.', { exact: false }).waitFor();
    assert.equal(await page.locator('#snapshot').innerHTML(), '');
    assert.deepEqual(errores, []);
    assert(trafico.every(([metodo, ruta]) => metodo === 'GET' || ruta.endsWith('/session')));
    console.log('PASA Chromium: artefacto, navegador sin SDK, primera lectura, cero/nulo, 360 px, tema oscuro, 503, recuperación y suspensión.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
