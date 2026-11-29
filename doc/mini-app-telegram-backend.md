# Backend privado de la Mini App MA-1

La prueba usa un proyecto Supabase nuevo y exclusivo para MA-1, un bot de pruebas y datos sintéticos. En el proyecto privado se ejecuta `supabase/esquema.sql` seguido de `supabase/ma1-privado.sql`. La segunda secuencia retira el acceso público de la primera. Si se modifica o vuelve a ejecutar el esquema base, reaplicar la migración privada antes de conectar clientes.

## Variables privadas de Vercel

| Variable | Valor |
|---|---|
| `MA1_SUPABASE_URL` | URL HTTPS del proyecto privado |
| `MA1_SUPABASE_SERVICE_ROLE_KEY` | Clave `service_role` del proyecto privado |
| `MA1_TELEGRAM_BOT_TOKEN` | Token del bot de pruebas |
| `MA1_TELEGRAM_WEBHOOK_SECRET` | Secreto aleatorio del webhook de pruebas, usado también al registrarlo en Telegram |
| `MA1_WOKWI_KEY` | Clave aleatoria independiente con al menos 24 caracteres, compartida solo con la simulación de prueba |
| `MA1_WOKWI_DEVICE_ID` | ID del dispositivo simulado, por defecto `SIMBIO-01` |

Configura el webhook del bot de pruebas en `https://<prueba>/api/telegram/webhook`, con el secreto correspondiente y actualizaciones de tipo `message`. La Mini App se abre en `https://<prueba>/web/telegram/`. Las rutas de sesión, registro y snapshot están bajo `/api/telegram/`. Verifica que el artefacto estático se limite a los archivos públicos de la Mini App antes de desplegar.

Para simular, usa `SUPABASE_URL` igual a la URL del despliegue de pruebas, sin barra final, y `SUPABASE_KEY` igual a `MA1_WOKWI_KEY`. El proxy recibe únicamente `POST` de lotes, lecturas y eventos, conserva las claves de conflicto y el comportamiento de reenvío del firmware. Usa la clave de simulación para escribir datos sintéticos y la clave privilegiada solo en las funciones del servidor.

## Operación administrativa

El operador con acceso al SQL Editor privado puede aprobar y asignar un registro pendiente. Reemplaza los valores de muestra por el ID verificado y un lote de ese proyecto de prueba.

```sql
begin;
update ma1_privado.productores
  set estado = 'aprobado'
  where usuario = '1001' and estado = 'pendiente';
insert into ma1_privado.asignaciones (usuario, lote_id)
  values ('1001', 'MM-20261128-072126')
  on conflict do nothing;
commit;
```

Para retirar un lote, elimina su fila de `ma1_privado.asignaciones`. Para suspender el acceso global, cambia `ma1_privado.productores.estado` a `suspendido`. La siguiente consulta aplica el cambio. Las solicitudes de contacto y pruebas firmadas tienen ventanas temporales, pero sus registros siguen en la base hasta que el operador los depure. En el entorno sintético se pueden limpiar con las sesiones vencidas y los límites antiguos, conservando los IDs de actualización durante la prueba.

## Verificación

- `node --test server/telegram/tests/*.test.mjs` cubre validación del dato firmado, sesión, errores, vinculación y contrato de ingesta.
- En PostgreSQL de pruebas, ejecuta `server/telegram/tests/privacidad.sql` después de las migraciones. Las verificaciones se deshacen al terminar.
- Queda por ejecutar la aceptación contra Telegram, Vercel y Supabase privados de prueba y medir la cadena de Wokwi. [Plan MA-1](mini-app-telegram-plan.md)

## Interfaz de prueba

Configura el menú del bot de prueba para abrir `/web/telegram/` del dominio del despliegue. Abrir esa página en un navegador normal muestra cómo entrar desde Telegram. El cliente carga el SDK oficial y consulta las funciones del mismo origen.

Verificación local del cliente con el SDK y las respuestas simuladas:

```sh
node --test web/telegram/*.test.mjs
node scripts/empaquetar-ma1.mjs
```

El artefacto de Vercel se genera en `.vercel/ma1-public/`. Las pruebas simuladas cubren apertura externa, consentimiento cancelado, reconexión, suspensión y respuestas tardías. La validación visual y el flujo completo con Telegram real quedan en QA integrado.
