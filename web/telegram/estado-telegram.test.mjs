import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearPanelTelegram } from './estado-telegram.mjs';

function preparar(estado, opciones = {}) {
  const renders = [];
  const prueba = {
    estado,
    captura: { loteActivo: { id: 'MM-prueba' } },
    llamadas: [],
  };
  const api = {
    async sesion(pruebaFirmada) {
      prueba.llamadas.push(pruebaFirmada);
      return { estado: prueba.estado, token: 'local', expiresAt: new Date(Date.now() + 60000).toISOString() };
    },
    async registro() { return { estado: prueba.estado }; },
    async snapshot() { return prueba.captura; },
    async solicitarContacto() {
      prueba.llamadas.push('solicitud');
      return { estado: 'sin_registro', expiresAt: 'pendiente' };
    },
  };
  const panel = crearPanelTelegram({
    api,
    telegram: { initData: 'datos de prueba', requestContact: (responder) => responder(false) },
    mostrar: (vista) => renders.push(vista),
    ...opciones,
  });
  return { panel, prueba, api, vista: () => renders.at(-1) };
}

test('fuera de Telegram no consulta la API', async () => {
  const { panel, prueba, vista } = preparar('aprobado', { telegram: undefined });
  await panel.iniciar();
  assert.equal(vista().estado, 'fuera_telegram');
  assert.deepEqual(prueba.llamadas, []);
});

test('mantiene la última captura ante fallos temporales y la quita al suspender', async () => {
  const { panel, prueba, api, vista } = preparar('aprobado');
  try {
    await panel.iniciar();
    assert.equal(vista().snapshot.loteActivo.id, 'MM-prueba');
    const capturar = api.snapshot;
    api.snapshot = async () => { throw new Error('sin conexión'); };
    await panel.actualizar();
    assert.match(vista().aviso, /conexión/);
    assert.equal(vista().snapshot.loteActivo.id, 'MM-prueba');
    api.snapshot = capturar;
    await panel.actualizar();
    assert.equal(vista().aviso, undefined);
    prueba.estado = 'suspendido';
    await panel.actualizar();
    assert.equal(vista().estado, 'suspendido');
    assert.equal(vista().snapshot, undefined);
  } finally {
    panel.detener();
  }
});

test('solicita consentimiento antes de abrir el contacto y admite cancelación', async () => {
  const { panel, prueba, vista } = preparar('sin_registro');
  try {
    await panel.iniciar();
    await panel.compartir();
    assert.deepEqual(prueba.llamadas, ['datos de prueba', 'solicitud']);
    assert.match(vista().aviso, /No se compartió/);
    prueba.estado = 'pendiente';
    await panel.actualizar();
    assert.equal(vista().estado, 'pendiente');
    assert.equal(vista().snapshot, undefined);
  } finally {
    panel.detener();
  }
});

test('descarta una captura tardía cuando se deja la página', async () => {
  const { panel, api, vista } = preparar('aprobado');
  let resolver;
  let capturando;
  const iniciada = new Promise((resolverInicio) => { capturando = resolverInicio; });
  api.snapshot = () => new Promise((resolverCaptura) => {
    resolver = resolverCaptura;
    capturando();
  });
  const inicio = panel.iniciar();
  await iniciada;
  panel.detener();
  resolver({ loteActivo: { id: 'tardío' } });
  await inicio;
  assert.equal(vista().snapshot, undefined);
});
