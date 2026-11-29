import { avisoFrescura, panelHTML } from '../presentacion.mjs';
import { crearApiTelegram } from './api.mjs';
import { crearPanelTelegram } from './estado-telegram.mjs';

const mensajes = {
  cargando: 'Abriendo el panel…',
  fuera_telegram: 'Abre este panel desde el menú del bot SIMBIO en Telegram.',
  sesion_vencida: 'Cierra esta ventana y vuelve a abrir el panel desde Telegram para renovar tu acceso.',
  pendiente: 'Tu solicitud está pendiente de aprobación por el equipo SIMBIO.',
  suspendido: 'Tu acceso está suspendido. Comunícate con el equipo SIMBIO.',
  sin_acceso: 'Tu cuenta no tiene acceso a este lote.',
};

const estadoPanel = document.querySelector('#estado');
const registro = document.querySelector('#registro');
const boton = document.querySelector('#compartir');
const reintentar = document.querySelector('#reintentar');
const frescura = document.querySelector('#frescura');
const contenido = document.querySelector('#snapshot');

const telegram = window.Telegram?.WebApp;
function aplicarTema() {
  document.documentElement.dataset.tema = telegram?.colorScheme === 'dark' ? 'oscuro' : 'claro';
}
aplicarTema();
telegram?.onEvent?.('themeChanged', aplicarTema);

const panel = crearPanelTelegram({
  api: crearApiTelegram(),
  telegram,
  visible: () => !document.hidden,
  mostrar({ estado, snapshot, aviso, disponible, compartiendo }) {
    let mensaje = mensajes[estado] ?? '';
    if (estado === 'sin_registro' && !disponible) {
      mensaje = 'Actualiza Telegram para poder compartir tu teléfono.';
    }
    if (estado === 'aprobado' && !snapshot) mensaje = 'Consultando lotes asignados…';
    if (aviso) mensaje = snapshot ? 'Mostrando datos anteriores. ' + aviso : aviso;
    if (estadoPanel.textContent !== mensaje) estadoPanel.textContent = mensaje;
    estadoPanel.hidden = !mensaje;
    registro.hidden = estado !== 'sin_registro' || !disponible;
    boton.disabled = compartiendo;
    reintentar.hidden = !aviso || estado === 'sin_registro';
    const alerta = avisoFrescura(snapshot?.lectura, Date.now());
    if (frescura.textContent !== alerta) frescura.textContent = alerta;
    frescura.hidden = !alerta;
    const html = snapshot ? panelHTML(snapshot) : '';
    if (contenido.dataset.render !== html) {
      contenido.innerHTML = html;
      contenido.dataset.render = html;
    }
  },
});

boton.addEventListener('click', panel.compartir);
reintentar.addEventListener('click', () => void panel.iniciar());
document.addEventListener('visibilitychange', panel.visibilidad);
window.addEventListener('online', panel.visibilidad);
window.addEventListener('pagehide', () => {
  telegram?.offEvent?.('themeChanged', aplicarTema);
  panel.detener();
});
window.addEventListener('pageshow', ({ persisted }) => {
  if (!persisted) return;
  aplicarTema();
  telegram?.onEvent?.('themeChanged', aplicarTema);
  void panel.iniciar();
});
void panel.iniciar();
