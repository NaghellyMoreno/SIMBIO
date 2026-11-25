export function observarPanel(fuente, mostrar, enLinea) {
  let revision = 0;
  let snapshot = null;

  async function reconciliar() {
    const consulta = ++revision;
    if (!enLinea()) {
      mostrar({ estado: 'desconectado', snapshot });
      return;
    }
    let actual;
    try {
      actual = await fuente.getSnapshot();
    } catch (error) {
      if (consulta !== revision) return;
      mostrar({ estado: error?.code === 'offline' ? 'desconectado' : 'error', snapshot });
      return;
    }
    if (consulta !== revision) return;
    snapshot = actual;
    mostrar({ estado: 'listo', snapshot });
  }

  let cancelar;
  return {
    iniciar() {
      cancelar = fuente.subscribe(reconciliar);
      return reconciliar();
    },
    reconciliar,
    detener() {
      revision += 1;
      cancelar?.();
      cancelar = null;
    },
  };
}
