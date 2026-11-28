export function crearApiTelegram(enviar = fetch) {
  async function consultar(ruta, { token, cuerpo, metodo = 'GET', signal } = {}) {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (cuerpo) headers['Content-Type'] = 'application/json';
    const respuesta = await enviar('/api/telegram/' + ruta, {
      method: metodo,
      headers,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      cache: 'no-store',
      signal,
    });
    if (!respuesta.ok) {
      const error = new Error('Consulta no disponible');
      error.status = respuesta.status;
      throw error;
    }
    return respuesta.json();
  }

  return {
    sesion: (initData, signal) => consultar('session', { cuerpo: { initData }, metodo: 'POST', signal }),
    registro: (token, signal) => consultar('registration', { token, signal }),
    solicitarContacto: (token, signal) => consultar('registration', { token, metodo: 'POST', signal }),
    snapshot: (token, signal) => consultar('snapshot', { token, signal }),
  };
}
