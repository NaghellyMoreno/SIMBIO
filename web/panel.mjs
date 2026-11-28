import { crearFuenteLocal, escenarios } from './datos.mjs';
import { observarPanel } from './estado.mjs';
import { crearHistorialAlarmas } from './historial-alarmas.mjs';
import { avisoFrescura, icono, panelHTML } from './presentacion.mjs';
import { configuracionValida, crearFuenteSupabase } from './supabase.mjs';

const parametros = new URLSearchParams(location.search);

// Supabase si web/config.mjs tiene URL y clave; datos locales si falta o con ?fuente=local
async function cargarSupabase() {
  if (parametros.get('fuente') === 'local') return null;
  try {
    const { supabase } = await import('./config.mjs');
    return configuracionValida(supabase) ? supabase : null;
  } catch {
    return null;
  }
}

const configSupabase = await cargarSupabase();
const modoLocal = !configSupabase;
const selector = document.querySelector('#escenario');
const solicitado = parametros.get('escenario');
const escenarioInicial = escenarios.some(({ id }) => id === solicitado) ? solicitado : 'activo';
let relojControlado = modoLocal && escenarioInicial === 'limite' ? Date.now() : null;
const ahora = () => relojControlado ?? Date.now();
const fuente = modoLocal
  ? crearFuenteLocal({ escenario: escenarioInicial, ahora })
  : crearFuenteSupabase(configSupabase);

const etiquetaFuente = document.querySelector('.source-label');
if (!modoLocal) document.querySelector('.demo').remove();

function mostrarFuente(conectado) {
  if (modoLocal) return;
  etiquetaFuente.lastChild.textContent = conectado ? ' En vivo · Supabase' : ' Supabase · sin conexión';
  etiquetaFuente.classList.toggle('live', conectado);
}
mostrarFuente(true);

const contenido = document.querySelector('#snapshot');
const estadoConexion = document.querySelector('#connection-status');
const avisoConexion = document.querySelector('#connection-notice');
const avisoTiempo = document.querySelector('#freshness-notice');
const estadoTiempo = document.querySelector('#freshness-status');
const navegacion = document.querySelector('#lectura-nav');
const reintentar = document.querySelector('#reintentar');
const historial = crearHistorialAlarmas(fuente);
let ultimaLectura = null;

for (const elemento of document.querySelectorAll('[data-icon]')) {
  elemento.innerHTML = icono(elemento.dataset.icon);
}

function escribir(elemento, texto) {
  if (elemento.textContent !== texto) elemento.textContent = texto;
}

function actualizarFrescura() {
  const aviso = avisoFrescura(ultimaLectura, ahora());
  avisoTiempo.hidden = !aviso;
  escribir(estadoTiempo, aviso);
}

function mostrar({ estado, snapshot }) {
  const conectado = estado === 'listo';
  let texto = '';
  if (estado === 'desconectado') texto = 'Sin conexión con la fuente de datos.';
  if (estado === 'error') texto = 'Error al consultar los datos del panel.';
  if (!conectado && snapshot) texto += ' Se muestran datos anteriores.';
  avisoConexion.hidden = conectado;
  mostrarFuente(conectado);
  escribir(estadoConexion, texto);
  reintentar.hidden = conectado;
  navegacion.hidden = !snapshot?.lectura;
  if (conectado) contenido.innerHTML = panelHTML(snapshot);
  historial.actualizarContexto(snapshot, estado);
  ultimaLectura = snapshot?.lectura ?? null;
  actualizarFrescura();
}

const fuenteObservada = {
  subscribe: fuente.subscribe,
  getSnapshot: () => fuente.getSnapshot().catch((error) => {
    console.warn('[SIMBIO]', error.message, error.detalle ?? '');
    throw error;
  }),
};
const panel = observarPanel(fuenteObservada, mostrar, () => navigator.onLine);

if (modoLocal) iniciarDemo();

function iniciarDemo() {
for (const { id, etiqueta } of escenarios) {
  selector.add(new Option(etiqueta, id));
}
selector.value = escenarioInicial;
const demoConexion = document.querySelector('#demo-connection');
const demoResultado = document.querySelector('#demo-result');
const avanzarReloj = document.querySelector('[data-accion="avanzar-reloj"]');
let simulaConexion = escenarioInicial !== 'desconectado';
let simulaError = escenarioInicial === 'error';

function mostrarDemo() {
  const conexion = simulaConexion ? 'Fuente conectada' : 'Fuente desconectada';
  escribir(demoConexion, simulaError ? `${conexion} · error de consulta simulado` : conexion);
  avanzarReloj.hidden = relojControlado == null;
}

selector.addEventListener('change', () => {
  relojControlado = selector.value === 'limite' ? Date.now() : null;
  simulaConexion = selector.value !== 'desconectado';
  simulaError = selector.value === 'error';
  fuente.seleccionarEscenario(selector.value);
  escribir(demoResultado, '');
  mostrarDemo();
});

function cambiarConexion(enLinea) {
  simulaConexion = enLinea;
  fuente.cambiarConexion(enLinea);
}

function cambiarError(activar) {
  simulaError = activar;
  fuente.simularError(activar);
}

const acciones = {
  'publicar-lectura': [fuente.publicarLectura, 'Publicación de lectura simulada solicitada.'],
  'reenviar-lectura': [fuente.reenviarLectura, 'Reenvío de lectura anterior solicitado.'],
  'iniciar-lote': [fuente.iniciarLote, 'Inicio de lote simulado solicitado.'],
  'cerrar-lote': [fuente.cerrarLote, 'Cierre de lote simulado solicitado.'],
  desconectar: [() => cambiarConexion(false), 'Fuente local desconectada.'],
  reconectar: [() => cambiarConexion(true), 'Fuente local reconectada.'],
  'simular-error': [() => cambiarError(true), 'Error de consulta simulado.'],
  'resolver-error': [() => cambiarError(false), 'Error de consulta resuelto.'],
  'avanzar-reloj': [() => {
    relojControlado += 1_000;
    actualizarFrescura();
  }, 'Reloj de prueba avanzado 1 segundo.'],
};

for (const boton of document.querySelectorAll('[data-accion]')) {
  const [accion, resultado] = acciones[boton.dataset.accion];
  boton.addEventListener('click', () => {
    accion();
    escribir(demoResultado, resultado);
    mostrarDemo();
  });
}
mostrarDemo();
}
reintentar.addEventListener('click', panel.reconciliar);

let reloj;
function iniciar() {
  panel.iniciar();
  reloj = window.setInterval(actualizarFrescura, 1_000);
  window.addEventListener('offline', panel.reconciliar);
  window.addEventListener('online', panel.reconciliar);
  window.addEventListener('online', historial.recuperarConexion);
}

window.addEventListener('pagehide', () => {
  panel.detener();
  historial.detener();
  window.clearInterval(reloj);
  window.removeEventListener('offline', panel.reconciliar);
  window.removeEventListener('online', panel.reconciliar);
  window.removeEventListener('online', historial.recuperarConexion);
});
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) iniciar();
});

iniciar();
