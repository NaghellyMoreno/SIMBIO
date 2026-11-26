#!/usr/bin/env node
// Ayuda a configurar el bot de Telegram de SIMBIO antes de cargarlo al ESP32.
//
//   TELEGRAM_TOKEN=123:ABC node scripts/telegram-config.mjs
//       Verifica el token y lista los chats que escribieron al bot (su chat_id).
//       Antes, escriba /start al bot (o agréguelo a un grupo y escriba /start@SuBot).
//   TELEGRAM_TOKEN=123:ABC node scripts/telegram-config.mjs --probar <chat_id>
//       Envía un mensaje de prueba a ese chat.
//
// Este script no confirma los mensajes leídos: el ESP32 los verá igual.
// Cierre el script antes de encender el ESP32 (no pueden leer a la vez).
import { pathToFileURL } from 'node:url';

export async function llamar(token, metodo, cuerpo, pedir = globalThis.fetch) {
  const respuesta = await pedir(`https://api.telegram.org/bot${token}/${metodo}`, cuerpo
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }
    : {});
  const datos = await respuesta.json().catch(() => ({}));
  if (!datos.ok) throw new Error(`${metodo}: HTTP ${respuesta.status} ${datos.description ?? ''}`.trim());
  return datos.result;
}

export function chatsDe(actualizaciones) {
  const chats = new Map();
  for (const { message, my_chat_member: miembro } of actualizaciones) {
    const chat = message?.chat ?? miembro?.chat;
    if (chat) chats.set(String(chat.id), chat.title ?? ([chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username));
  }
  return chats;
}

async function principal() {
  const token = process.env.TELEGRAM_TOKEN ?? '';
  if (!/^\d+:[\w-]{30,}$/.test(token)) {
    console.error('Defina TELEGRAM_TOKEN con el token que entrega @BotFather.');
    process.exit(2);
  }
  const yo = await llamar(token, 'getMe');
  console.log(`Bot: @${yo.username} (${yo.first_name})`);
  const i = process.argv.indexOf('--probar');
  if (i > 0) {
    const chat = process.argv[i + 1];
    await llamar(token, 'sendMessage', { chat_id: chat, text: '🔔 Prueba de SIMBIO: el bot puede escribir en este chat.' });
    console.log(`Mensaje enviado a ${chat}. Ponga en secrets.h:  #define TELEGRAM_CHAT_ID "${chat}"`);
    return;
  }
  const webhook = await llamar(token, 'getWebhookInfo');
  if (webhook.url) console.warn(`Atención: el bot tiene un webhook (${webhook.url}). El ESP32 necesita que no haya: use deleteWebhook.`);
  const chats = chatsDe(await llamar(token, 'getUpdates?timeout=0&limit=100'));
  if (!chats.size) {
    console.log(`Nadie ha escrito al bot todavía. Abra https://t.me/${yo.username}, escriba /start y vuelva a ejecutar.`);
    return;
  }
  console.log('Chats que escribieron al bot:');
  for (const [id, nombre] of chats) console.log(`  ${id.padEnd(16)} ${nombre ?? ''}`);
  console.log('Copie el chat_id en simbio/secrets.h:  #define TELEGRAM_CHAT_ID "<chat_id>"');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  principal().catch((error) => { console.error(error.message); process.exit(1); });
}
