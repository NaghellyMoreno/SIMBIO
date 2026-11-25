const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function ejecutar() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, timeout: 8000 });
  console.log('Chromium', browser.version());
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(2500);
  const solicitudes = [];
  const errores = [];
  page.on('request', r => solicitudes.push([r.method(), new URL(r.url()).origin]));
  page.on('pageerror', e => errores.push(String(e)));
  const base = 'http://127.0.0.1:8000/web/';
  const el = selector => page.locator(selector);
  const campo = name => el('[data-campo="' + name + '"]');
  const texto = value => page.getByText(value, { exact: true });
  const captura = name => page.screenshot({ path: 'doc/qa/panel-en-vivo/' + name + '.png', fullPage: true });
  const control = name => el('[data-accion="' + name + '"]').click();
  const escenario = async id => {
    await page.goto(base + '?escenario=' + id);
    await page.waitForFunction(() => !document.querySelector('#connection-status').textContent.includes('Cargando'));
  };
  const demo = () => el('summary').click();
  const verificar = async (id, fn) => {
    try { console.log(id, 'PASA', await fn() || ''); }
    catch (e) { process.exitCode = 1; console.log(id, 'FALLA', String(e)); }
  };
  const comprobarCampos = async valores => {
    for (const [name, esperado] of Object.entries(valores)) assert.match(await campo(name).innerText(), esperado);
  };
  try {
    await verificar('PV-01', async () => {
      await escenario('activo');
      assert.equal(await el('#lote-title').innerText(), 'MM-20261121-000002');
      await comprobarCampos({ ph: /5,80 pH/, temp_liquido: /29,8 °C/, nivel_cm: /21,7 cm/, volumen_l: /10,2 L/, gas_indice: /0 \/ 100.*Índice cualitativo/s, temp_ambiente: /23,5 °C/, humedad_ambiente: /66,4 %/ });
      await captura('escritorio');
      await page.setViewportSize({ width: 360, height: 800 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
      await escenario('actuadores');
      await comprobarCampos({ humedad_ambiente: /No disponible/ });
      await captura('movil');
      return '7 variables, gas 0/100, humedad nula, ancho sin desborde 360';
    });
    await verificar('PV-02', async () => {
      for (const [id, detalle] of [['sin-activo', /000001.*Cierre: \d{4}-\d{2}-\d{2}/s], ['cierre-sin-fecha', /000001.*Cierre: No disponible/s], ['vacio', /No hay lotes cerrados/]]) {
        await escenario(id);
        await texto('Sin lote activo').waitFor();
        assert.match(await el('#snapshot').innerText(), detalle);
      }
      return 'cierre con fecha, sin fecha y fuente vacía';
    });
    await verificar('PV-03', async () => {
      for (const id of ['sin-lecturas', 'sin-filas']) {
        await escenario(id);
        await texto('Esperando la primera lectura').waitFor();
        assert.equal(await el('#lote-title').innerText(), 'MM-20261121-000002');
        assert.equal(await campo('ph').count(), 0);
      }
      await escenario('activo'); await demo(); await control('iniciar-lote');
      await texto('Esperando la primera lectura').waitFor();
      assert.equal(await campo('ph').count(), 0);
      return 'ambos fixtures y transición desde lectura visible';
    });
    await verificar('PV-04', async () => {
      const tiempos = [];
      for (const id of ['activo', 'sin-lecturas']) {
        await escenario(id); await demo();
        await page.evaluate(() => {
          const snapshot = document.querySelector('#snapshot');
          document.addEventListener('click', e => {
            if (e.target.dataset.accion === 'publicar-lectura') window.qaInicio = performance.now();
          }, { capture: true, once: true });
          new MutationObserver((_, observer) => {
            if (snapshot.querySelector('[data-campo=ph]')?.innerText.includes('6,10')) {
              window.qaFin = performance.now();
              observer.disconnect();
            }
          }).observe(snapshot, { childList: true });
        });
        await control('publicar-lectura');
        await page.waitForFunction(() => window.qaFin);
        tiempos.push(await page.evaluate(() => Math.round(window.qaFin - window.qaInicio)));
        await control('reenviar-lectura');
        await page.waitForTimeout(250);
        await comprobarCampos({ ph: /6,10 pH/ });
      }
      for (const t of tiempos) assert.ok(t < 60000);
      await escenario('varios-activos');
      await comprobarCampos({ ph: /5,80 pH/ });
      return 'publicación → render (ms): ' + tiempos.join(', ') + '; reenvío y fila ajena ignorados';
    });
    await verificar('PV-05', async () => {
      const nivel = 'Nivel bajo: calentador bloqueado';
      const ph = 'pH demasiado ácido (< 3,0)';
      const temp = 'Temperatura lejos de la consigna';
      const filas = [
        ['activo', 'normal', 'Normal', []],
        ['aviso', 'warning', 'Aviso', [temp]],
        ['critico', 'critical', 'Crítica', [nivel, ph]],
        ['mixto', 'critical', 'Crítica', [nivel, ph, temp]],
        ['alarma-desconocida', 'warning', 'Aviso', ['Se recibieron bits de alarma desconocidos.']],
        ['sin-alarmas-informadas', 'neutral', 'No disponible', []],
      ];
      const colores = new Set();
      for (const [id, clase, palabra, alarmas] of filas) {
        await escenario(id);
        const estado = el('.process.' + clase);
        assert.equal(await estado.innerText(), palabra);
        if (['activo', 'aviso', 'critico'].includes(id)) {
          colores.add(await estado.locator('.dot').evaluate(e => getComputedStyle(e).backgroundColor));
        }
        assert.deepEqual(await el('#alarmas li').allTextContents(), alarmas);
        if (id === 'activo') await texto('Sin alarmas').waitFor();
        if (id === 'sin-alarmas-informadas') await texto('Alarmas: No disponible').waitFor();
      }
      assert.equal(colores.size, 3);
      return [...colores].join(' / ');
    });
    await verificar('PV-06', async () => {
      await escenario('activo');
      await comprobarCampos({ bomba_aire: /ENCENDIDO/, calentador: /APAGADO/, valvula_melaza: /No disponible/ });
      await escenario('actuadores');
      await comprobarCampos({ bomba_aire: /APAGADO/, calentador: /No disponible/, valvula_melaza: /ENCENDIDO/, setpoint: /30,5 °C/, dosis_acum: /0$/, aire_min_acum: /0,0 min$/ });
      assert.equal(await el('#actuadores button, #actuadores input, #actuadores a').count(), 0);
      return 'estados rotados, acumulados cero y consigna 30,5 °C';
    });
    await verificar('PV-07', async () => {
      await escenario('limite'); assert.equal(await el('#freshness-notice').isVisible(), false);
      await demo(); await control('avanzar-reloj');
      await texto('Sin datos recientes: revise la conexión del prototipo').waitFor();
      await escenario('atrasado');
      await comprobarCampos({ ts: /hora estimada/, inicio: /hora estimada/, recibido_en: /Recepción: \d{4}-\d{2}-\d{2}/ });
      assert.equal(await el('#freshness-notice').isVisible(), true);
      for (const id of ['captura-nula', 'captura-futura']) {
        await escenario(id);
        await texto('Frescura indeterminada: revise la hora de captura.').waitFor();
      }
      const { avisoFrescura, panelHTML } = await import('../../../web/presentacion.mjs');
      const ts = '2026-11-21T02:00:00Z';
      const lectura = { ts, ts_estimada: true, t_lote_s: 93784, recibido_en: '2026-11-21T02:02:00Z' };
      const reloj = Date.parse(ts);
      assert.equal(avisoFrescura(lectura, reloj + 299999), '');
      assert.equal(avisoFrescura(lectura, reloj + 300000), '');
      assert.match(avisoFrescura(lectura, reloj + 300001), /Sin datos recientes/);
      assert.match(avisoFrescura({ ts: 'inválida' }, reloj), /Frescura indeterminada/);
      const html = panelHTML({ loteActivo: { id: 'A', inicio: ts }, lectura });
      assert.match(html, /1 d 2 h 3 min/);
      assert.match(html, /Captura: 2026-11-20 21:00:00/);
      return '300→301 s en UI, +1 ms en módulo y 2026-11-20 en zona Bogotá';
    });
    await verificar('PV-08', async () => {
      await page.route('**/panel.mjs', async route => {
        await new Promise(resolve => setTimeout(resolve, 300)); await route.continue();
      });
      await page.goto(base, { waitUntil: 'commit' });
      await texto('Cargando datos del panel…').waitFor();
      await el('#lote-title').waitFor();
      await demo(); await control('desconectar');
      await texto('Sin conexión con la fuente de datos. Se muestran datos anteriores.').waitFor();
      await control('publicar-lectura');
      await verificarPhAnterior();
      await control('reconectar');
      await page.waitForFunction(() => document.querySelector('[data-campo=ph]')?.innerText.includes('6,10'));
      await control('simular-error');
      await texto('Error al consultar los datos del panel. Se muestran datos anteriores.').waitFor();
      await el('#reintentar').click();
      await texto('Error al consultar los datos del panel. Se muestran datos anteriores.').waitFor();
      await control('resolver-error');
      await el('#connection-notice').waitFor({ state: 'hidden' });
      const { observarPanel } = await import('../../../web/estado.mjs');
      const consultas = [];
      const vistas = [];
      let invalidar;
      const panel = observarPanel({
        subscribe(fn) { invalidar = fn; return () => {}; },
        getSnapshot() { return new Promise(resolve => consultas.push(resolve)); },
      }, vista => vistas.push(vista), () => true);
      const primera = panel.iniciar();
      const segunda = invalidar();
      consultas[1]({ loteActivo: { id: 'nuevo' } });
      await segunda;
      consultas[0]({ loteActivo: { id: 'viejo' } });
      await primera;
      panel.detener();
      assert.deepEqual(vistas.map(v => v.snapshot.loteActivo.id), ['nuevo']);
      return 'carga, offline/online, error, reintento y descarte del resultado viejo';
    });
    async function verificarPhAnterior() { await comprobarCampos({ ph: /5,80 pH/ }); }
    await verificar('PV-09', async () => {
      await escenario('activo');
      const resumen = el('summary');
      for (let i = 0; i < 10 && !(await resumen.evaluate(e => e === document.activeElement)); i++) {
        await page.keyboard.press('Tab');
      }
      assert.equal(await resumen.evaluate(e => e === document.activeElement && e.matches(':focus-visible')), true);
      await page.keyboard.press('Enter');
      await el('#escenario').waitFor();
      await page.keyboard.press('Tab');
      assert.equal(await el('#escenario').evaluate(e => e === document.activeElement), true);
      await page.keyboard.press('Shift+Tab');
      assert.equal(await resumen.evaluate(e => e === document.activeElement), true);
      await captura('foco');
      assert.deepEqual([...new Set(solicitudes.map(v => v.join(' ')))], ['GET http://127.0.0.1:8000']);
      assert.deepEqual(errores, []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
      return 'Tab, Mayús+Tab, Enter, foco visible y solo GET local';
    });
    await verificar('PV-10', async () => {
      await escenario('varios-activos');
      assert.equal(await el('#lote-title').innerText(), 'MM-20261121-000002');
      await demo(); await control('cerrar-lote');
      await page.waitForFunction(() => document.querySelector('#lote-title')?.innerText.endsWith('000003'));
      await control('iniciar-lote');
      await texto('Esperando la primera lectura').waitFor();
      const nuevo = await el('#lote-title').innerText();
      assert.notEqual(nuevo, 'MM-20261121-000003');
      await control('cerrar-lote');
      await texto('Sin lote activo').waitFor();
      return '000002 → 000003 → ' + nuevo + ' sin lectura → sin activo';
    });
  } finally {
    await browser.close();
  }
}

ejecutar().catch(error => { console.error(error); process.exitCode = 1; });
