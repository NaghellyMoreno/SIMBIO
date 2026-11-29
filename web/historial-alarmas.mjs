import { fecha, textoAlarma } from './presentacion.mjs';

const tipos = {
  alarma_critica: ['Crítica', 'critical'],
  aviso: ['Aviso', 'warning'],
  alarma_resuelta: ['Resuelta', 'resolved'],
};

function mostrarEvento(evento) {
  const fila = document.createElement('li');
  const tipo = document.createElement('span');
  const detalle = document.createElement('strong');
  const captura = document.createElement('span');
  const tiempo = document.createElement('span');
  const [etiqueta, clase] = tipos[evento.tipo];
  tipo.className = `historial-tipo ${clase}`;
  tipo.textContent = etiqueta;
  detalle.textContent = textoAlarma(evento.detalle);
  captura.textContent = `Captura: ${fecha(evento.ts, evento.ts_estimada)}`;
  tiempo.textContent = `Tiempo del lote: ${evento.t_lote_s == null ? 'No disponible' : `${evento.t_lote_s} s`}`;
  fila.append(tipo, detalle, captura, tiempo);
  return fila;
}

export function crearHistorialAlarmas(fuente, signal) {
  const buscar = document.querySelector('#buscar-lote-alarmas');
  const idInput = document.querySelector('#id-lote-alarmas');
  const automatico = document.querySelector('#lote-alarmas-automatico');
  const enlaceActivas = document.querySelector('#enlace-alarmas-activas');
  const contexto = document.querySelector('#lote-del-historial');
  const estado = document.querySelector('#estado-del-historial');
  const lista = document.querySelector('#eventos-del-historial');
  const actualizar = document.querySelector('#actualizar-historial');
  const mas = document.querySelector('#mas-eventos');
  const vistos = new Set();
  let loteAutomatico = null;
  let idManual = null;
  let loteVisible = null;
  let cursor = null;
  let revision = 0;
  let fuenteLista = false;
  let errorContexto = null;
  let consultaEnCurso = false;
  let fallo = false;

  function rotular(lote) {
    loteVisible = lote;
    const tipo = lote?.estado === 'cerrado' ? 'Lote cerrado' : 'Lote activo';
    contexto.textContent = lote ? `${tipo} · ${lote.id}` : '';
  }

  function mostrarPagina(eventos, reemplazar) {
    if (reemplazar) {
      vistos.clear();
      lista.replaceChildren();
    }
    for (const evento of eventos) {
      if (vistos.has(evento.uid_evento)) continue;
      lista.append(mostrarEvento(evento));
      vistos.add(evento.uid_evento);
    }
    lista.hidden = vistos.size === 0;
  }

  async function consultar({ paginaSiguiente = false, cambiarLote = false } = {}) {
    const consulta = ++revision;
    if (cambiarLote) {
      mostrarPagina([], true);
      rotular(null);
    }
    if (!paginaSiguiente) cursor = null;
    actualizar.disabled = true;
    mas.disabled = true;
    consultaEnCurso = true;
    estado.textContent = 'Cargando historial…';
    fallo = false;
    try {
      if (!navigator.onLine) throw { code: 'offline' };
      if (!idManual && !fuenteLista && errorContexto) throw errorContexto;
      const lote = paginaSiguiente ? loteVisible
        : idManual ? await fuente.getLotePorId(idManual) : loteAutomatico;
      if (consulta !== revision) return;
      rotular(lote);
      if (!lote) {
        estado.textContent = idManual ? 'No se encontró un lote con ese ID.' : 'No hay lotes para consultar.';
        return;
      }
      const { eventos, cursorSiguiente } = await fuente.getPaginaAlarmas(lote.id, cursor);
      if (consulta !== revision) return;
      cursor = cursorSiguiente;
      mostrarPagina(eventos, !paginaSiguiente);
      estado.textContent = vistos.size
        ? `${vistos.size} ${vistos.size === 1 ? 'evento' : 'eventos'} en el historial.`
        : 'Este lote no tiene alarmas registradas.';
    } catch (error) {
      if (consulta !== revision) return;
      fallo = true;
      const mensaje = error?.code === 'offline' ? 'Sin conexión con el historial.' : 'Error al consultar el historial.';
      estado.textContent = mensaje + (vistos.size ? ' Se muestran eventos anteriores.' : '');
    } finally {
      if (consulta === revision) {
        consultaEnCurso = false;
        actualizar.disabled = false;
        if (cursor === null && mas === document.activeElement) actualizar.focus();
        mas.hidden = cursor === null;
        mas.disabled = false;
      }
    }
  }

  buscar.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const id = idInput.value.trim();
    if (!id) return;
    const cambio = id !== idManual;
    idManual = id;
    automatico.hidden = false;
    consultar({ cambiarLote: cambio });
  }, { signal });
  automatico.addEventListener('click', () => {
    idManual = null;
    idInput.value = '';
    idInput.focus();
    automatico.hidden = true;
    consultar({ cambiarLote: true });
  }, { signal });
  actualizar.addEventListener('click', () => consultar(), { signal });
  mas.addEventListener('click', () => consultar({ paginaSiguiente: true }), { signal });

  return {
    actualizarContexto(snapshot, estadoPanel) {
      enlaceActivas.hidden = !snapshot?.lectura;
      if (estadoPanel !== 'listo') {
        errorContexto = { code: estadoPanel === 'desconectado' ? 'offline' : 'query' };
        if (!fuenteLista && !idManual && !snapshot) {
          estado.textContent = estadoPanel === 'desconectado'
            ? 'Sin conexión con el historial.' : 'Error al consultar el historial.';
        }
        return;
      }
      const lote = snapshot.loteActivo ?? snapshot.ultimoCerrado;
      const cambio = loteAutomatico?.id !== lote?.id;
      const primeraConsulta = !fuenteLista;
      errorContexto = null;
      loteAutomatico = lote;
      fuenteLista = true;
      if (!idManual && (cambio || primeraConsulta)) consultar({ cambiarLote: cambio });
      else if (!idManual && lote && loteVisible?.estado !== lote.estado) rotular(lote);
    },
    recuperarConexion() {
      if (fallo) consultar();
    },
    limpiar() {
      idInput.value = '';
      automatico.hidden = true;
      enlaceActivas.hidden = true;
      estado.textContent = 'Cargando historial…';
      mas.hidden = true;
      mostrarPagina([], true);
      rotular(null);
    },
    detener() {
      revision += 1;
      if (consultaEnCurso) {
        estado.textContent = 'Actualiza el historial para continuar la consulta.';
        consultaEnCurso = false;
      }
      actualizar.disabled = false;
      mas.disabled = false;
      fuenteLista = false;
    },
  };
}
