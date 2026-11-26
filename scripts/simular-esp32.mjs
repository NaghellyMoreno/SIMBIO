#!/usr/bin/env node
// Simula el ESP32 de SIMBIO escribiendo en Supabase con las mismas peticiones
// del firmware (Simulacion/simbio/nube.cpp y registro.cpp). Sirve para probar
// el panel web y los permisos sin Wokwi ni hardware.
//
// Uso (desde la raíz del repositorio):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_KEY=sb_publishable_... \
//     node scripts/simular-esp32.mjs [--intervalo 5] [--lecturas 0] [--alarma] [--cerrar]
//
//   --intervalo N  segundos entre lecturas (5 como en Wokwi)
//   --lecturas N   número de lecturas y salir (0 = hasta Ctrl+C)
//   --alarma       a partir de la tercera lectura el nivel baja (alarma crítica)
//   --cerrar       cierra el lote al terminar (también con Ctrl+C)
import { pathToFileURL } from 'node:url';

export const DISPOSITIVO = 'SIMBIO-SIM';
const BITS = { nivel_bajo: 1, temp_fuera: 64 };

export function crearClienteDispositivo({ url, clave, fetch: pedir = globalThis.fetch }) {
  const base = `${url.replace(/\/+$/, '')}/rest/v1/`;
  async function post(tabla, conflicto, combinar, cuerpo) {
    const encabezados = {
      apikey: clave,
      'Content-Type': 'application/json',
      Prefer: combinar ? 'resolution=merge-duplicates,return=minimal' : 'resolution=ignore-duplicates,return=minimal',
    };
    if (clave.startsWith('eyJ')) encabezados.Authorization = `Bearer ${clave}`;
    const respuesta = await pedir(`${base}${tabla}?on_conflict=${conflicto}`, {
      method: 'POST', headers: encabezados, body: JSON.stringify(cuerpo),
    });
    if (!respuesta.ok) {
      const texto = await respuesta.text().catch(() => '');
      throw new Error(`${tabla} -> HTTP ${respuesta.status}: ${texto.slice(0, 220)}`);
    }
    return respuesta.status;
  }
  return {
    lote: (fila) => post('lotes', 'id', true, fila),
    lecturas: (filas) => post('lecturas', 'lote_id,t_lote_s', false, filas),
    eventos: (filas) => post('eventos', 'uid_evento', false, filas),
  };
}

const r2 = (v) => Math.round(v * 100) / 100;
const isoSinMs = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z');

function idLote(ms) {
  // MM-AAAAMMDD-HHMMSS en hora de Colombia (UTC-5), como el firmware
  const local = new Date(ms - 5 * 3600_000).toISOString();
  return `MM-${local.slice(0, 10).replaceAll('-', '')}-${local.slice(11, 19).replaceAll(':', '')}`;
}

// Lectura con las mismas columnas que registrarAhora() del firmware
export function lecturaSimulada(lote, tLoteS, ahoraMs, { nivelBajo = false } = {}) {
  const temp = 30 + 0.4 * Math.sin(tLoteS / 120);
  const nivel = nivelBajo ? 17.5 : 21.5 + 0.2 * Math.sin(tLoteS / 300);
  const alarmas = nivelBajo ? BITS.nivel_bajo : 0;
  return {
    lote_id: lote.id,
    t_lote_s: tLoteS,
    ts: isoSinMs(ahoraMs),
    ts_estimada: false,
    ph: r2(6.2 - tLoteS / 20_000),
    ph_mv: r2(2600 + tLoteS / 100),
    temp_liquido: r2(temp),
    temp_ambiente: 23.4,
    humedad_ambiente: 66,
    nivel_cm: r2(nivel),
    volumen_l: r2(nivel * 348 / 1000),
    gas_indice: 12,
    bomba_aire: Math.floor(tLoteS / 20) % 2 === 0,
    calentador: !nivelBajo && temp < 29.9,
    valvula_melaza: false,
    aire_min_acum: r2(tLoteS / 120),
    dosis_acum: Math.floor(tLoteS / 90),
    setpoint: 30,
    alarmas,
    semaforo: alarmas ? 'rojo' : 'verde',
  };
}

export function loteSimulado(ahoraMs, uid = 'SIM:00:00:01') {
  return {
    id: idLote(ahoraMs), uid_rfid: uid, dispositivo: DISPOSITIVO,
    inicio: isoSinMs(ahoraMs), inicio_estimado: false, estado: 'activo',
  };
}

export function eventoSimulado(lote, secuencia, tLoteS, ahoraMs, tipo, detalle) {
  return {
    uid_evento: `${DISPOSITIVO}-${lote.id}-${secuencia}`, lote_id: lote.id, t_lote_s: tLoteS,
    ts: isoSinMs(ahoraMs), ts_estimada: false, tipo, detalle, dispositivo: DISPOSITIVO,
  };
}

function argumentos(lista) {
  const valor = (nombre, defecto) => {
    const i = lista.indexOf(nombre);
    return i >= 0 ? Number(lista[i + 1]) : defecto;
  };
  return {
    intervalo: valor('--intervalo', 5), lecturas: valor('--lecturas', 0),
    alarma: lista.includes('--alarma'), cerrar: lista.includes('--cerrar'),
  };
}

async function principal() {
  const url = process.env.SUPABASE_URL ?? '';
  const clave = process.env.SUPABASE_KEY ?? '';
  if (!url || !clave) {
    console.error('Defina SUPABASE_URL y SUPABASE_KEY (clave anon/publishable). Ver Simulacion/README.md, sección 4.');
    process.exit(2);
  }
  const op = argumentos(process.argv.slice(2));
  const cliente = crearClienteDispositivo({ url, clave });
  const inicio = Date.now();
  const lote = loteSimulado(inicio);
  let secuencia = 0;
  let enviadas = 0;
  let alarmaActiva = false;

  await cliente.lote(lote);
  await cliente.eventos([eventoSimulado(lote, ++secuencia, 0, inicio, 'inicio_lote', 'tarjeta SIM:00:00:01 (simulador)')]);
  console.log(`Lote ${lote.id} iniciado. Lecturas cada ${op.intervalo} s. Ctrl+C para terminar.`);

  async function cerrar() {
    const ahora = Date.now();
    const t = Math.floor((ahora - inicio) / 1000);
    await cliente.eventos([eventoSimulado(lote, ++secuencia, t, ahora, 'cierre_lote', 'simulador')]);
    await cliente.lote({ ...lote, estado: 'cerrado', fin: isoSinMs(ahora), duracion_s: t, aire_min_total: r2(t / 120), dosis_total: Math.floor(t / 90) });
    console.log(`Lote ${lote.id} cerrado.`);
  }

  async function tick() {
    const ahora = Date.now();
    const t = Math.floor((ahora - inicio) / 1000);
    const nivelBajo = op.alarma && enviadas >= 2;
    await cliente.lecturas([lecturaSimulada(lote, t, ahora, { nivelBajo })]);
    if (nivelBajo && !alarmaActiva) {
      alarmaActiva = true;
      await cliente.eventos([eventoSimulado(lote, ++secuencia, t, ahora, 'alarma_critica', 'nivel_bajo')]);
    }
    enviadas++;
    console.log(`  lectura t_lote_s=${t}${nivelBajo ? ' (nivel bajo)' : ''}`);
  }

  let detenido = false;
  const terminar = async () => {
    if (detenido) return;
    detenido = true;
    if (op.cerrar) await cerrar().catch((e) => console.error(e.message));
    process.exit(0);
  };
  process.on('SIGINT', terminar);

  for (;;) {
    try {
      await tick();
    } catch (error) {
      console.error(error.message);
      if (/HTTP 40[134]/.test(error.message)) {
        console.error('Revise la URL, la clave y que haya ejecutado supabase/esquema.sql.');
        process.exit(1);
      }
    }
    if (op.lecturas && enviadas >= op.lecturas) break;
    await new Promise((listo) => setTimeout(listo, op.intervalo * 1000));
  }
  await terminar();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) principal();
