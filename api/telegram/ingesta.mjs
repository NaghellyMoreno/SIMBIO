import { crearIngesta } from '../../server/telegram/ingesta.mjs'
import { envolver } from '../../server/telegram/respuestas.mjs'
import { repositorioConfigurado } from '../../server/telegram/supabase.mjs'

export default envolver(['POST'], (req) => crearIngesta({
  repo: repositorioConfigurado(),
  claveWokwi: process.env.MA1_WOKWI_KEY,
  dispositivo: process.env.MA1_WOKWI_DEVICE_ID
})(req))
