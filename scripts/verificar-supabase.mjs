#!/usr/bin/env node
// Lee de Supabase lo mismo que el panel web y muestra el resultado.
// Comprueba URL, clave, tablas, vista ultima_lectura y permisos de lectura.
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_KEY=sb_publishable_... node scripts/verificar-supabase.mjs
import { crearFuenteSupabase } from '../web/supabase.mjs';

const url = process.env.SUPABASE_URL ?? '';
const clave = process.env.SUPABASE_KEY ?? '';
if (!url || !clave) {
  console.error('Defina SUPABASE_URL y SUPABASE_KEY (clave anon/publishable).');
  process.exit(2);
}
try {
  const { loteActivo, ultimoCerrado, lectura } = await crearFuenteSupabase({ url, clave }).getSnapshot();
  if (loteActivo) {
    console.log(`Lote activo: ${loteActivo.id} (inicio ${loteActivo.inicio ?? 'sin fecha'})`);
    if (lectura) {
      const edad = Math.round((Date.now() - Date.parse(lectura.ts)) / 1000);
      console.log(`Última lectura: t_lote_s=${lectura.t_lote_s}, pH ${lectura.ph}, T ${lectura.temp_liquido} °C, nivel ${lectura.nivel_cm} cm, semáforo ${lectura.semaforo}, hace ${edad} s`);
    } else console.log('El lote activo aún no tiene lecturas.');
  } else {
    console.log(ultimoCerrado ? `Sin lote activo. Último cerrado: ${ultimoCerrado.id}` : 'Conexión correcta: aún no hay lotes.');
  }
  console.log('OK: el panel web puede leer este proyecto.');
} catch (error) {
  console.error(`Falló la lectura (${error.code}): ${error.message} ${error.detalle ?? ''}`);
  if (error.status === 401 || error.status === 403) console.error('Revise la clave y las políticas RLS (ejecute supabase/esquema.sql).');
  if (error.status === 404) console.error('Revise la URL o ejecute supabase/esquema.sql.');
  process.exit(1);
}
