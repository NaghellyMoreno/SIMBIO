import { crearOperaciones } from '../../server/telegram/operaciones.mjs'
import { envolver } from '../../server/telegram/respuestas.mjs'
import { repositorioConfigurado } from '../../server/telegram/supabase.mjs'

export default envolver(['GET', 'POST'], (req) => crearOperaciones({
  repo: repositorioConfigurado(),
  tokenBot: process.env.MA1_TELEGRAM_BOT_TOKEN,
  secretoWebhook: process.env.MA1_TELEGRAM_WEBHOOK_SECRET
}).registration(req))
