export function crearRepositorio({ url, clave, fetchImpl = fetch }) {
  if (!url || !clave || new URL(url).protocol !== 'https:') {
    throw new Error('Falta configurar Supabase privado')
  }

  async function solicitar(ruta, opciones) {
    const respuesta = await fetchImpl(new URL(`/rest/v1/${ruta}`, url), {
      ...opciones,
      signal: AbortSignal.timeout(4000),
      headers: {
        apikey: clave,
        Authorization: `Bearer ${clave}`,
        'Content-Type': 'application/json',
        ...opciones.headers
      }
    })
    return respuesta
  }

  async function rpc(funcion, args) {
    const respuesta = await solicitar(`rpc/${funcion}`, {
      method: 'POST',
      body: JSON.stringify(args)
    })
    if (!respuesta.ok) throw new Error('Fallo de persistencia')
    return respuesta.json()
  }

  return {
    rpc,
    enviarTelemetria(tabla, conflicto, cuerpo, preferencia) {
      return solicitar(`${tabla}?on_conflict=${encodeURIComponent(conflicto)}`, {
        method: 'POST',
        headers: { Prefer: preferencia },
        body: JSON.stringify(cuerpo)
      })
    }
  }
}

export function repositorioConfigurado() {
  return crearRepositorio({
    url: process.env.MA1_SUPABASE_URL,
    clave: process.env.MA1_SUPABASE_SERVICE_ROLE_KEY
  })
}
