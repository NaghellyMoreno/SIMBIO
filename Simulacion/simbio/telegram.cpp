// =====================================================================
//  SIMBIO – Notificaciones y consultas por Telegram (Bot API)
//
//  * Avisa al chat configurado de las alarmas, el inicio y el cierre del
//    lote, las dosis, los reinicios y la calibración del pH.
//  * Responde /estado, /alarmas, /lote y /ayuda. Solo consulta: no da
//    órdenes al prototipo (S13); el control queda en el ESP32.
//  * telegramEvento() corre en el núcleo 1 (loop) y solo encola el texto.
//    El envío y el sondeo corren en la tarea de red (núcleo 0, nube.cpp),
//    así una respuesta lenta de Telegram nunca detiene el control.
//  * Sin TELEGRAM_CHAT_ID el bot responde a quien le escriba con su chat_id
//    (modo de configuración) y no envía notificaciones.
// =====================================================================
#include "simbio.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <algorithm>

struct MensajeTg { char texto[TG_TEXTO_MAX]; };

static QueueHandle_t colaTg = nullptr;
static int64_t offsetTg = 0;
static uint32_t tSondeo = 0, esperaHastaMs = 0, fallos = 0;
static bool saludoEnviado = false, avisoWebhook = false;

// Anti-repetición por bit de alarma (solo se usa desde el núcleo 1)
static uint32_t ultimoAvisoMs[15] = {0};
static bool avisoEnviado[15] = {false};
static bool avisoPendiente[15] = {false};   // reapareció dentro de la ventana: se avisa al vencer
static uint32_t tRevision = 0;
static bool pospuestaAvisada = false;       // un solo aviso hasta la siguiente dosis

static const char *TEXTO_ALARMA[15] = {
  "Nivel bajo: calentador bloqueado",
  "Nivel alto: dosis pospuesta",
  "Sin lectura de nivel",
  "Temperatura >= 38 °C",
  "Sensor de temperatura sin respuesta",
  "pH demasiado ácido (< 3,0)",
  "Temperatura lejos de la consigna",
  "El pH no baja (> 6,5 tras el tiempo de gracia)",
  "Sonda de pH desconectada",
  "Índice de gases alto",
  "Sensor ambiente sin respuesta",
  "Tarjeta SD no disponible",
  "Sin wifi",
  "Lector RFID sin respuesta",
  "pH sin calibrar",
};

bool telegramConfigurado() { return strlen(TELEGRAM_TOKEN) > 20; }
static bool hayDestino() { return telegramConfigurado() && strlen(TELEGRAM_CHAT_ID) > 0; }

// ---------------------------------------------------------------- Formato
static String num(float v, bool ok, int dec, const char *unidad) {
  if (!ok || isnan(v)) return "--";
  String s = String(v, dec);
  s.replace('.', ',');
  return s + unidad;
}

static String duracion(uint32_t s) {
  char b[32];
  snprintf(b, sizeof(b), "%lu d %lu h %lu min", (unsigned long)(s / 86400), (unsigned long)(s / 3600 % 24),
           (unsigned long)(s / 60 % 60));
  return b;
}

static String horaTexto() {
  bool est;
  uint32_t ep = epochAhora(est);
  if (ep == 0) return "sin hora";
  char b[24];
  fmtLocal(ep, b, sizeof(b), "%Y-%m-%d %H:%M:%S");
  return String(b) + (est ? " (estimada)" : "");
}

static int indiceAlarma(const String &nombre) {
  for (int i = 0; i < 15; i++) if (nombre == nombreAlarma(1u << i)) return i;
  return -1;
}

static String listaAlarmas(uint32_t m) {
  if (!m) return "Sin alarmas";
  String s;
  for (int pasada = 0; pasada < 2; pasada++) {           // críticas primero
    for (int i = 0; i < 15; i++) {
      uint32_t bit = 1u << i;
      bool critica = bit & AL_CRITICAS;
      if (!(m & bit) || critica != (pasada == 0)) continue;
      s += critica ? "🔴 " : "🟡 ";
      s += TEXTO_ALARMA[i];
      s += '\n';
    }
  }
  s.trim();
  return s;
}

static String resumenLecturas() {
  const Lecturas &L = E.lec;
  return String("pH ") + num(L.ph, L.okPh, 2, "") + " · T caldo " + num(L.tempLiq, L.okTemp, 1, " °C") +
         " · nivel " + num(L.nivelCm, L.okNivel, 1, " cm");
}

static const char *textoModoTg() {
  switch (E.modo) {
    case Modo::ESPERA: return "en espera (sin lote)";
    case Modo::ARMADO: return "tarjeta leída, esperando LOTE";
    case Modo::OPERACION: return "en operación";
    case Modo::CALIBRACION: return "calibrando pH";
  }
  return "?";
}

static String textoEstado() {
  const Lecturas &L = E.lec;
  String s = String("📊 ") + DISPOSITIVO_ID + " · " + textoModoTg() + "\n";
  if (E.lote.activo) s += String("Lote ") + E.lote.id + " · " + duracion(loteSegundos()) + "\n";
  s += String("Semáforo: ") + textoSemaforo() + "\n\n";
  s += String("pH: ") + num(L.ph, L.okPh, 2, "") + "\n";
  s += String("T caldo: ") + num(L.tempLiq, L.okTemp, 1, " °C") + " (consigna " + num(E.setpoint, true, 1, " °C") + ")\n";
  s += String("Nivel: ") + num(L.nivelCm, L.okNivel, 1, " cm") + " · " + num(L.volumenL, L.okNivel, 1, " L") + "\n";
  s += String("Gases: ") + (L.okGas ? num(L.gasIdx, true, 0, " /100") : String("precalentando")) + "\n";
  s += String("Ambiente: ") + num(L.tempAmb, L.okDht, 1, " °C") + " · " + num(L.humAmb, L.okDht, 0, " %") + "\n\n";
  s += String("Bomba de aire: ") + (E.sal.aire ? "ENCENDIDA" : "apagada") + "\n";
  s += String("Calentador: ") + (E.sal.calentador ? "ENCENDIDO" : "apagado") + "\n";
  s += String("Válvula de melaza: ") + (E.sal.valvula ? "ABIERTA" : "cerrada") + "\n";
  if (E.lote.activo) s += String("Aire acumulado: ") + num(E.lote.aireS / 60.0f, true, 1, " min") +
                          " · dosis " + E.lote.dosis + "\n";
  s += String("\nAlarmas:\n") + listaAlarmas(E.alarmas) + "\n\n";
  s += String("WiFi ") + (int)WiFi.RSSI() + " dBm · SD " + (E.sdOk ? "OK" : "no") + " · nube " +
       (nubeConfigurada() ? String(colaPendientes()) + " pendientes" : String("sin configurar")) + "\n";
  s += String("🕒 ") + horaTexto();
  return s;
}

static String textoLote() {
  if (!E.lote.activo) {
    if (E.lote.id[0]) return String("Sin lote activo. Último lote: ") + E.lote.id + " (" + duracion(E.lote.segPrevios) +
                             ", " + E.lote.dosis + " dosis)";
    return "Sin lote activo.";
  }
  String s = String("🧫 Lote ") + E.lote.id + "\nTarjeta: " + E.lote.uid + "\n";
  if (E.lote.inicioEpoch) {
    char b[24];
    fmtLocal(E.lote.inicioEpoch, b, sizeof(b), "%Y-%m-%d %H:%M");
    s += String("Inicio: ") + b + (E.lote.inicioEst ? " (estimado)" : "") + "\n";
  }
  s += String("Tiempo: ") + duracion(loteSegundos()) + "\n";
  s += String("Aire acumulado: ") + num(E.lote.aireS / 60.0f, true, 1, " min") + "\n";
  s += String("Dosis de melaza: ") + E.lote.dosis;
  if (E.lote.proxDosisS > loteSegundos()) s += String(" (próxima en ") + duracion(E.lote.proxDosisS - loteSegundos()) + ")";
  return s;
}

static const char *AYUDA =
  "Comandos de SIMBIO (solo consulta):\n"
  "/estado – lecturas, actuadores y alarmas\n"
  "/alarmas – alarmas activas\n"
  "/lote – datos del lote activo\n"
  "/ayuda – esta lista\n\n"
  "El bot también avisa de alarmas, inicio y cierre de lote y dosis de melaza.";

// ---------------------------------------------------------------- Cola (núcleo 1)
void telegramInicio() {
  colaTg = xQueueCreate(TG_COLA_MAX, sizeof(MensajeTg));
  if (!telegramConfigurado()) Serial.println("[TELEGRAM] Sin configurar (TELEGRAM_TOKEN en secrets.h)");
  else if (!hayDestino()) Serial.println("[TELEGRAM] Falta TELEGRAM_CHAT_ID: escriba al bot y él le dirá su chat_id");
  else Serial.println("[TELEGRAM] Configurado");
}

void telegramEncolar(const String &texto) {
  if (!colaTg || !hayDestino()) return;
  MensajeTg m;
  strlcpy(m.texto, texto.c_str(), sizeof(m.texto));
  if (xQueueSend(colaTg, &m, 0) != pdTRUE) {      // cola llena: se descarta el más antiguo
    MensajeTg viejo;
    xQueueReceive(colaTg, &viejo, 0);
    xQueueSend(colaTg, &m, 0);
  }
}

static bool dentroDeVentana(int i) {
  return ultimoAvisoMs[i] && millis() - ultimoAvisoMs[i] < (uint32_t)TG_REPETIR_S * 1000UL;
}

static void avisarAlarma(int i, bool repetida) {
  bool critica = (1u << i) & AL_CRITICAS;
  ultimoAvisoMs[i] = millis();
  avisoEnviado[i] = true;
  avisoPendiente[i] = false;
  String lote = E.lote.activo ? String("\nLote ") + E.lote.id : String("");
  telegramEncolar(String(critica ? "🔴 ALARMA CRÍTICA" : "🟡 Aviso") + (repetida ? " (se repite)" : "") + "\n" +
                  TEXTO_ALARMA[i] + lote + "\n" + resumenLecturas() + "\n🕒 " + horaTexto());
}

// Llamar en cada vuelta de loop(): avisa las alarmas que reaparecieron dentro
// de la ventana anti-repetición y siguen activas cuando esta vence.
void telegramActualizar() {
  if (!hayDestino() || millis() - tRevision < 1000) return;
  tRevision = millis();
  for (int i = 0; i < 15; i++) {
    if (!avisoPendiente[i] || dentroDeVentana(i)) continue;
    if (E.lote.activo && (E.alarmas & (1u << i))) avisarAlarma(i, true);
    else avisoPendiente[i] = false;
  }
}

void telegramEvento(const char *tipo, const String &detalle) {
  if (!hayDestino()) return;
  String t = String(tipo);
  String lote = E.lote.activo ? String("\nLote ") + E.lote.id : String("");
  String msg;

  if (t == "alarma_critica" || t == "aviso") {
    int i = indiceAlarma(detalle);
    if (i < 0) return;
    if (!((1u << i) & AL_CRITICAS) && !TG_AVISAR_AVISOS) return;
    if (avisoEnviado[i]) return;
    if (dentroDeVentana(i)) { avisoPendiente[i] = true; return; }   // alarma intermitente
    avisarAlarma(i, false);
    return;
  } else if (t == "alarma_resuelta") {
    int i = indiceAlarma(detalle);
    if (i < 0) return;
    avisoPendiente[i] = false;
    if (!avisoEnviado[i]) return;
    avisoEnviado[i] = false;
    if (!((1u << i) & AL_CRITICAS)) return;       // solo se confirma la solución de las críticas
    msg = String("✅ Resuelta: ") + TEXTO_ALARMA[i] + lote + "\n" + resumenLecturas();
  } else if (t == "inicio_lote") {
    pospuestaAvisada = false;
    msg = String("▶️ Lote ") + E.lote.id + " iniciado (" + detalle + ")\nConsigna " + num(E.setpoint, true, 1, " °C");
  } else if (t == "cierre_lote") {
    msg = String("⏹ Lote ") + E.lote.id + " cerrado (" + detalle + ")\nDuración " + duracion(loteSegundos()) +
          " · aire " + num(E.lote.aireS / 60.0f, true, 1, " min") + " · " + E.lote.dosis + " dosis";
  } else if (t == "reanudacion") {
    msg = String("🔄 El equipo se reinició y reanudó el lote ") + E.lote.id + " (" + duracion(loteSegundos()) + ")";
  } else if (t == "dosis_melaza") {
    pospuestaAvisada = false;
    if (!TG_AVISAR_DOSIS) return;
    msg = String("💧 Dosis de melaza: ") + detalle + lote;
  } else if (t == "dosis_pospuesta") {
    if (pospuestaAvisada) return;
    pospuestaAvisada = true;
    msg = String("⚠️ Dosis pospuesta (se reintenta sola): ") + detalle + lote;
  } else if (t == "calibracion_ph") {
    msg = String("🧪 pH calibrado: ") + detalle;
  } else if (t == "tarjeta_ajena") {
    msg = String("🪪 Se acercó otra tarjeta (") + detalle + ") con el lote " + E.lote.id + " activo";
  } else if (t == "setpoint") {
    msg = String("🌡 Consigna cambiada a ") + detalle + " °C" + lote;
  } else {
    return;
  }
  telegramEncolar(msg + "\n🕒 " + horaTexto());
}

// ---------------------------------------------------------------- HTTP (núcleo 0)
static int tgPeticion(const char *metodo, const String *cuerpo, String &resp) {
  WiFiClientSecure cliente;
  cliente.setInsecure();   // prototipo: no valida el certificado
  HTTPClient http;
  http.setTimeout(8000);
  String url = String("https://api.telegram.org/bot") + TELEGRAM_TOKEN + "/" + metodo;
  if (!http.begin(cliente, url)) return -1;
  int codigo;
  if (cuerpo) {
    http.addHeader("Content-Type", "application/json");
    codigo = http.POST(*cuerpo);
  } else {
    codigo = http.GET();
  }
  resp = codigo > 0 ? http.getString() : HTTPClient::errorToString(codigo);
  http.end();
  return codigo;
}

static int tgEnviar(const char *chatId, const char *texto) {
  JsonDocument d;
  d["chat_id"] = chatId;
  d["text"] = texto;
  d["disable_web_page_preview"] = true;
  String cuerpo, resp;
  serializeJson(d, cuerpo);
  int c = tgPeticion("sendMessage", &cuerpo, resp);
  if (c != 200) Serial.printf("[TELEGRAM] sendMessage -> HTTP %d: %s\n", c, resp.substring(0, 160).c_str());
  return c;
}

static void responderComando(const char *chat, String texto) {
  texto.trim();
  int esp = texto.indexOf(' ');
  if (esp > 0) texto = texto.substring(0, esp);
  int arroba = texto.indexOf('@');                // /estado@SimbioBot en grupos
  if (arroba > 0) texto = texto.substring(0, arroba);
  texto.toLowerCase();

  String r;
  if (texto == "/estado") r = textoEstado();
  else if (texto == "/alarmas") r = E.modo == Modo::OPERACION || E.alarmas ? listaAlarmas(E.alarmas) : String("Sin alarmas (no hay lote activo)");
  else if (texto == "/lote") r = textoLote();
  else if (texto == "/start" || texto == "/ayuda" || texto == "/help") r = AYUDA;
  else if (texto.startsWith("/")) r = "Comando no reconocido. Escriba /ayuda";
  else return;                                    // mensajes normales en un grupo: se ignoran
  tgEnviar(chat, r.c_str());
}

static void sondear() {
  char ruta[80];
  snprintf(ruta, sizeof(ruta), "getUpdates?timeout=0&limit=5&offset=%lld", (long long)offsetTg);
  String resp;
  int c = tgPeticion(ruta, nullptr, resp);
  if (c == 409) {
    if (!avisoWebhook) Serial.println("[TELEGRAM] HTTP 409: el bot tiene un webhook u otro programa lee getUpdates");
    avisoWebhook = true;
    esperaHastaMs = millis() + 60000;
    return;
  }
  if (c != 200) {
    fallos++;
    esperaHastaMs = millis() + std::min<uint32_t>(60000, 3000 * fallos);
    if (c == 401 || c == 404) Serial.println("[TELEGRAM] Token inválido: revise TELEGRAM_TOKEN");
    else Serial.printf("[TELEGRAM] getUpdates -> HTTP %d\n", c);
    return;
  }
  fallos = 0;
  JsonDocument filtro;
  filtro["result"][0]["update_id"] = true;
  filtro["result"][0]["message"]["chat"]["id"] = true;
  filtro["result"][0]["message"]["text"] = true;
  JsonDocument doc;
  if (deserializeJson(doc, resp, DeserializationOption::Filter(filtro))) return;
  for (JsonObject u : doc["result"].as<JsonArray>()) {
    offsetTg = u["update_id"].as<int64_t>() + 1;  // confirma el mensaje en el próximo sondeo
    JsonVariant chatId = u["message"]["chat"]["id"];
    const char *texto = u["message"]["text"] | "";
    if (chatId.isNull() || !texto[0]) continue;
    char chat[24];
    snprintf(chat, sizeof(chat), "%lld", (long long)chatId.as<int64_t>());
    if (!hayDestino()) {
      Serial.printf("[TELEGRAM] Mensaje del chat %s. Ponga TELEGRAM_CHAT_ID \"%s\" en secrets.h\n", chat, chat);
      String r = String("SIMBIO aún no tiene chat autorizado.\nSu chat_id es ") + chat +
                 "\nCópielo en TELEGRAM_CHAT_ID de simbio/secrets.h y vuelva a cargar el firmware.";
      tgEnviar(chat, r.c_str());
    } else if (strcmp(chat, TELEGRAM_CHAT_ID) == 0) {
      responderComando(chat, texto);
    } else {
      Serial.printf("[TELEGRAM] Mensaje ignorado de un chat no autorizado (%s)\n", chat);
    }
  }
}

void telegramAtender() {
  if (!telegramConfigurado() || !colaTg) return;
  if ((int32_t)(millis() - esperaHastaMs) < 0) return;

  if (!saludoEnviado && hayDestino()) {
    saludoEnviado = true;
    String s = String("🟢 ") + DISPOSITIVO_ID + " en línea (firmware " + VERSION_FW + ", " +
               (SIMBIO_SIM ? "simulación Wokwi" : "prototipo real") + ")\n" +
               (E.lote.activo ? String("Lote activo: ") + E.lote.id : String("Sin lote activo")) +
               "\nEscriba /ayuda para ver los comandos.";
    telegramEncolar(s);
  }

  MensajeTg m;
  if (hayDestino() && xQueuePeek(colaTg, &m, 0) == pdTRUE) {
    int c = tgEnviar(TELEGRAM_CHAT_ID, m.texto);
    if (c == 200 || c == 400 || c == 403) {       // 400/403: chat inválido o bot bloqueado -> no reintentar
      xQueueReceive(colaTg, &m, 0);
      fallos = 0;
    } else {
      fallos++;
      esperaHastaMs = millis() + std::min<uint32_t>(60000, 3000 * fallos);
      return;
    }
  }

  if (millis() - tSondeo >= TG_SONDEO_MS) {
    tSondeo = millis();
    sondear();
  }
}

uint32_t telegramPendientes() { return colaTg ? uxQueueMessagesWaiting(colaTg) : 0; }
