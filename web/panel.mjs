import { crearAccesoEquipo } from './acceso-equipo.mjs';
import { crearFuenteLocal, escenarios } from './datos.mjs';
import { observarPanel } from './estado.mjs';
import { crearHistorialAlarmas } from './historial-alarmas.mjs';
import { avisoFrescura, icono, panelHTML } from './presentacion.mjs';
import { configuracionValida, crearFuenteSupabase } from './supabase.mjs';

const parametros = new URLSearchParams(location.search);

const vistaPanel = document.querySelector('#vista-panel');

const configuracion = await import('./config.mjs').catch(() => null);
const supabase = configuracion?.supabase;
const modoEquipo = supabase?.acceso === 'equipo';
const configValida = configuracionValida(supabase);
const demoSolicitada = parametros.get('fuente') === 'local';
if (modoEquipo && (!demoSolicitada || !configValida)) {
  iniciarAccesoEquipo(supabase);
} else {
  abrirPanel(demoSolicitada || !configValida ? null : supabase);
}

if (parametros.get('telegram') === '1') {
  const sdk = document.createElement('script');
  sdk.src = 'https://telegram.org/js/telegram-web-app.js';
  sdk.async = true;
  sdk.addEventListener('load', () => window.Telegram?.WebApp?.ready(), { once: true });
  document.head.append(sdk);
}

function abrirPanel(configSupabase, validarSesion, retirarAcceso) {
  const modoLocal = !configSupabase;
  const eventos = new AbortController();
  const { signal } = eventos;
  vistaPanel.hidden = false;
  const selector = document.querySelector('#escenario');
  const solicitado = parametros.get('escenario');
  const escenarioInicial = escenarios.some(({ id }) => id === solicitado) ? solicitado : 'activo';
  let relojControlado = modoLocal && escenarioInicial === 'limite' ? Date.now() : null;
  const ahora = () => relojControlado ?? Date.now();
  const fuente = modoLocal
    ? crearFuenteLocal({ escenario: escenarioInicial, ahora })
    : crearFuenteSupabase(configSupabase);

  const etiquetaFuente = document.querySelector('.source-label');
  if (!modoLocal) document.querySelector('.demo')?.remove();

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
  async function consultar(operacion, ...argumentos) {
    try {
      return await operacion(...argumentos);
    } catch (error) {
      if (retirarAcceso && [401, 403].includes(error.status)) retirarAcceso();
      throw error;
    }
  }

  const historial = crearHistorialAlarmas({
    getLotePorId: (...argumentos) => consultar(fuente.getLotePorId, ...argumentos),
    getPaginaAlarmas: (...argumentos) => consultar(fuente.getPaginaAlarmas, ...argumentos),
  }, signal);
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
    async getSnapshot() {
      await validarSesion?.();
      return consultar(fuente.getSnapshot);
    },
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
  reintentar.addEventListener('click', panel.reconciliar, { signal });

  let reloj;
  function iniciar() {
    panel.iniciar();
    reloj = window.setInterval(actualizarFrescura, 1_000);
    window.addEventListener('offline', panel.reconciliar);
    window.addEventListener('online', panel.reconciliar);
    window.addEventListener('online', historial.recuperarConexion);
  }

  function detener() {
    panel.detener();
    historial.detener();
    window.clearInterval(reloj);
    window.removeEventListener('offline', panel.reconciliar);
    window.removeEventListener('online', panel.reconciliar);
    window.removeEventListener('online', historial.recuperarConexion);
  }

  window.addEventListener('pagehide', detener, { signal });
  window.addEventListener('pageshow', (evento) => {
    if (evento.persisted) iniciar();
  }, { signal });

  iniciar();
  return () => {
    eventos.abort();
    detener();
    historial.limpiar();
    contenido.replaceChildren();
    navegacion.hidden = true;
    avisoTiempo.hidden = true;
    escribir(estadoTiempo, '');
    avisoConexion.hidden = false;
    escribir(estadoConexion, 'Cargando datos del panel…');
  };
}

function iniciarAccesoEquipo(config) {
  const acceso = document.querySelector('#acceso-equipo');
  const formulario = document.querySelector('#formulario-acceso');
  const estado = document.querySelector('#estado-acceso');
  const correo = document.querySelector('#correo-equipo');
  const contrasena = document.querySelector('#clave-equipo');
  const enviar = formulario.querySelector('button');
  const cerrar = document.querySelector('#cerrar-sesion');
  acceso.hidden = false;

  if (!configuracionValida(config)) {
    estado.textContent = 'El acceso de equipo no está configurado.';
    formulario.hidden = true;
    return;
  }

  const auth = crearAccesoEquipo(config);
  let sesionActual = null;
  let cerrarPanel;
  let relojSesion;
  let revisionPagina = 0;

  function terminar(sesion, mensaje) {
    if (sesionActual !== sesion) return;
    sesionActual = null;
    window.clearTimeout(relojSesion);
    cerrarPanel?.();
    cerrarPanel = null;
    vistaPanel.hidden = true;
    acceso.hidden = false;
    estado.textContent = mensaje;
    correo.focus();
  }

  cerrar.hidden = false;
  cerrar.addEventListener('click', () => terminar(sesionActual, 'Sesión cerrada.'));
  window.addEventListener('pagehide', () => {
    revisionPagina += 1;
    if (sesionActual) terminar(sesionActual, 'Inicia sesión para volver al panel.');
  });
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (enviar.disabled) return;
    const revision = revisionPagina;
    enviar.disabled = true;
    estado.textContent = 'Verificando acceso…';
    try {
      const sesion = await auth.iniciar(correo.value.trim(), contrasena.value);
      const permitido = await auth.verificar(sesion);
      if (revision !== revisionPagina) return;
      if (!permitido) {
        estado.textContent = 'Tu cuenta no tiene acceso al panel del equipo.';
        return;
      }
      sesionActual = sesion;
      acceso.hidden = true;
      const retirarAcceso = () => terminar(sesion, 'Se retiró el acceso al panel. Inicia sesión de nuevo.');
      const expirar = () => terminar(sesion, 'La sesión venció. Inicia sesión de nuevo.');
      relojSesion = window.setTimeout(expirar, Math.max(0, sesion.vence - Date.now()));
      async function validarSesion() {
        try {
          if (!await auth.verificar(sesion)) retirarAcceso();
        } catch (error) {
          if (error.code === 'sesion') expirar();
          throw error;
        }
        if (sesionActual !== sesion) throw new Error('La sesión ya no está activa.');
      }
      cerrarPanel = abrirPanel({ ...config, tokenSesion: sesion.tokenSesion }, validarSesion, retirarAcceso);
      document.querySelector('#panel').focus();
    } catch (error) {
      if (revision === revisionPagina) estado.textContent = error.message;
    } finally {
      contrasena.value = '';
      enviar.disabled = false;
    }
  });
}
