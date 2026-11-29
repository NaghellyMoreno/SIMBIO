const INTERVALO = 2500;
const ESPERA_MAXIMA = 30000;
const SIN_ACCESO = new Set([403, 404]);

export function crearPanelTelegram({ api, telegram, mostrar, visible = () => true, ahora = Date.now }) {
  let sesion;
  let estado;
  let snapshot;
  let aviso;
  let temporizador;
  let vencimiento;
  let solicitud;
  let compartiendo = false;
  let detenido = false;
  let pausa = INTERVALO;

  const disponible = typeof telegram?.requestContact === 'function' &&
    (typeof telegram.isVersionAtLeast !== 'function' || telegram.isVersionAtLeast('6.9'));

  function presentar() {
    mostrar({ estado, snapshot, aviso, disponible, compartiendo });
  }

  function retirar(nuevoEstado) {
    clearTimeout(temporizador);
    clearTimeout(vencimiento);
    solicitud?.abort();
    sesion = undefined;
    snapshot = undefined;
    aviso = undefined;
    estado = nuevoEstado;
    presentar();
  }

  function actualizarEstado(nuevoEstado) {
    estado = nuevoEstado;
    if (estado !== 'aprobado') snapshot = undefined;
  }

  async function ejecutar(accion) {
    if (detenido || solicitud) return;
    const control = new AbortController();
    solicitud = control;
    try {
      await accion(control.signal);
      if (control.signal.aborted) return;
      pausa = INTERVALO;
    } catch (error) {
      if (control.signal.aborted) return;
      if (error.status === 401) {
        retirar('sesion_vencida');
        return;
      }
      if (SIN_ACCESO.has(error.status)) actualizarEstado('sin_acceso');
      aviso = 'No se pudo consultar el servicio. Se volverá a intentar al recuperar la conexión.';
      pausa = Math.min(pausa * 2, ESPERA_MAXIMA);
    } finally {
      solicitud = undefined;
      if (!detenido && !control.signal.aborted) {
        presentar();
        if (sesion && visible()) temporizador = setTimeout(actualizar, pausa);
      }
    }
  }

  async function actualizar() {
    clearTimeout(temporizador);
    if (!sesion || !visible() || compartiendo) return;
    if (ahora() >= Date.parse(sesion.expiresAt)) return retirar('sesion_vencida');
    await ejecutar(async (signal) => {
      const token = sesion.token;
      const registro = await api.registro(token, signal);
      if (signal.aborted) return;
      actualizarEstado(registro.estado);
      if (estado === 'aprobado') {
        const actual = await api.snapshot(token, signal);
        if (signal.aborted) return;
        snapshot = actual;
      }
      if (estado !== 'sin_registro') aviso = undefined;
    });
  }

  async function iniciar() {
    detenido = false;
    if (!telegram?.initData) return retirar('fuera_telegram');
    telegram.ready?.();
    if (sesion) return actualizar();
    estado = 'cargando';
    aviso = undefined;
    presentar();
    await ejecutar(async (signal) => {
      const resultado = await api.sesion(telegram.initData, signal);
      if (signal.aborted) return;
      sesion = resultado;
      actualizarEstado(sesion.estado);
      const vigencia = Date.parse(sesion.expiresAt) - ahora();
      if (!(vigencia > 0)) return retirar('sesion_vencida');
      vencimiento = setTimeout(() => retirar('sesion_vencida'), vigencia);
    });
    if (sesion) await actualizar();
  }

  async function compartir() {
    if (!disponible || compartiendo || !sesion || estado !== 'sin_registro' || solicitud) return;
    clearTimeout(temporizador);
    compartiendo = true;
    aviso = undefined;
    presentar();
    await ejecutar(async (signal) => {
      const registro = await api.solicitarContacto(sesion.token, signal);
      if (signal.aborted) return;
      actualizarEstado(registro.estado);
      if (registro.estado !== 'sin_registro' || !registro.expiresAt) return;
      const confirmado = await new Promise((resolver) => {
        signal.addEventListener('abort', () => resolver(false), { once: true });
        telegram.requestContact(resolver);
      });
      if (signal.aborted) return;
      aviso = confirmado
        ? 'Contacto compartido. Esperando la confirmación del registro.'
        : 'No se compartió el contacto. Puedes intentarlo de nuevo.';
    });
    compartiendo = false;
    if (!detenido) presentar();
  }

  return {
    iniciar,
    compartir,
    actualizar,
    visibilidad() {
      if (visible()) void actualizar();
      else clearTimeout(temporizador);
    },
    detener() {
      detenido = true;
      compartiendo = false;
      retirar('cargando');
    },
  };
}
