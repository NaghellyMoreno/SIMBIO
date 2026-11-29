function errorAcceso(code, message) {
  return Object.assign(new Error(message), { code });
}

export function crearAccesoEquipo({ url, clave }, pedir = globalThis.fetch.bind(globalThis)) {
  const base = url.replace(/\/+$/, '');

  async function solicitar(ruta, opciones) {
    let respuesta;
    try {
      respuesta = await pedir(base + ruta, {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.timeout(8_000),
        ...opciones,
        headers: { apikey: clave, 'Content-Type': 'application/json', ...opciones.headers },
      });
    } catch {
      throw errorAcceso('offline', 'Sin conexión con el servicio de acceso.');
    }
    return respuesta;
  }

  return {
    async iniciar(correo, contrasena) {
      const respuesta = await solicitar('/auth/v1/token?grant_type=password', {
        body: JSON.stringify({ email: correo, password: contrasena }),
      });
      if (respuesta.status === 400 || respuesta.status === 401) {
        throw errorAcceso('credenciales', 'El correo o la contraseña no son válidos.');
      }
      if (!respuesta.ok) throw errorAcceso('query', 'No fue posible iniciar sesión.');
      const datos = await respuesta.json().catch(() => null);
      if (typeof datos?.access_token !== 'string' || !Number.isFinite(datos.expires_in) || datos.expires_in <= 0) {
        throw errorAcceso('query', 'El servicio no devolvió una sesión válida.');
      }
      return { tokenSesion: datos.access_token, vence: Date.now() + datos.expires_in * 1_000 };
    },

    async verificar({ tokenSesion, vence }) {
      if (Date.now() >= vence) throw errorAcceso('sesion', 'La sesión venció. Inicia sesión de nuevo.');
      const respuesta = await solicitar('/rest/v1/rpc/web_puede_leer', {
        headers: { Authorization: `Bearer ${tokenSesion}` },
        body: '{}',
      });
      if (respuesta.status === 401) throw errorAcceso('sesion', 'La sesión venció. Inicia sesión de nuevo.');
      if (respuesta.status === 403) return false;
      if (!respuesta.ok) throw errorAcceso('query', 'No fue posible verificar el acceso.');
      const permitido = await respuesta.json().catch(() => null);
      if (typeof permitido !== 'boolean') throw errorAcceso('query', 'La verificación del acceso no es válida.');
      return permitido;
    },
  };
}
