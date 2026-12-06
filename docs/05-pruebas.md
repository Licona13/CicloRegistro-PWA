# Etapa 5 (Académica) / Etapa 6 (Trabajo): Pruebas y Evidencias — CICLOREGISTRO PWA

**Fecha de ejecución:** 2026-12-05  
**Comando ejecutado:** `npm --prefix backend test` (`node --test tests/*.test.js`)  
**Resultado final:** **19 / 19 pruebas aprobadas** (2 suites: 14 pruebas integrales de escenarios `CP-01` a `CP-18` + 5 pruebas unitarias) · **0 fallidas** · **Duración total:** `911 ms`.

---

## 1. Estrategia y plan de pruebas

Para verificar las reglas de negocio (`RN-01` a `RN-15`) sin alterar los datos de demostración del evento *2.º Reto Bike Izúcar 2026*, la suite integral [escenarios.test.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/tests/escenarios.test.js):
1. Levanta el servidor Express real conectado a MySQL (`cicloregistro_pwa`).
2. Autentica los 5 perfiles operativos (`admin`, `operador`, `pagos`, `kits`, `comite`).
3. Crea un evento temporal aislado (`Evento Pruebas Automatizadas`) con categorías, reglas y rangos específicos para provocar duplicados, incompatibilidades de edad, agotamiento de cupo y colisiones concurrentes de dorsales.
4. Al finalizar (`after`), elimina únicamente los registros de prueba del evento temporal.

---

## 2. Matriz de casos ejecutados (`CP-01` a `CP-18`)

| ID | Escenario | Qué se validó exactamente | Resultado |
|---|---|---|---|
| `CP-01` | Registro correcto | `POST /api/public/inscripciones` con datos válidos -> HTTP `201`, folio `RBI26-XXXX`, estado `solicitud_recibida`. | **APROBADO** |
| `CP-02` | Campo obligatorio vacío | Envío omitiendo correo obligatorio -> HTTP `400` (`EMAIL_REQUIRED`). | **APROBADO** |
| `CP-03` | Posible duplicado | Registro con variación de espacios/acentos y mismo teléfono/fecha -> marcado `posible_duplicado = true`, estado `en_revision` y folio coincidente. | **APROBADO** |
| `CP-04` | Categoría incompatible | Participante de 26 años solicitando `Veteranos (60-99)` -> HTTP `400` (`CATEGORY_INCOMPATIBLE`). | **APROBADO** |
| `CP-05` | Cupo agotado | Intento de mover/confirmar un segundo participante en categoría con `cupo_maximo = 1` -> HTTP `409` (`QUOTA_FULL`). | **APROBADO** |
| `CP-06` | Rango inválido | Configuración `numero_inicial = 50 > numero_final = 10` -> HTTP `400` (`INVALID_RANGE`). | **APROBADO** |
| `CP-07` | Rangos conflictivos | Intento de configurar `U-005..020` traslapado con `U-001..010` -> HTTP `409` (`OVERLAPPING_BIB_RANGE`). | **APROBADO** |
| `CP-08` | Dorsal repetido | Inserción directa en MySQL del dorsal ya existente `T-001` -> bloqueada por restricción `UNIQUE` (`ER_DUP_ENTRY`). | **APROBADO** |
| `CP-09` | Asignación simultánea | Dos peticiones paralelas (`Promise.all`) de `admin` y `operador` solicitando el único dorsal `T-001` -> 1 obtiene `200 OK` y la otra `409 Conflict`. | **APROBADO** |
| `CP-10` | Cambio de categoría | Traslado del ganador de `T-001` hacia categoría con rango `U-001..010` -> cupo verificado, `T-001` pasa a `retenido`, estado a `confirmada` y se asigna `U-001`. | **APROBADO** |
| `CP-11` | Pago pendiente | Emisión de comprobante antes de validar pago -> devuelve `estado_pago: "pendiente"` y `dorsal_asignado_flag: false`. | **APROBADO** |
| `CP-12` | Entrega duplicada | Primera entrega `201 Created`; segundo intento sobre la misma inscripción -> HTTP `409` (`ALREADY_DELIVERED`). | **APROBADO** |
| `CP-13` | Sin conexión (PWA) | Verificación de existencia de `sw.js`, `manifest.webmanifest`, `offline.html` y que `GET /api/sync/snapshot` excluye `telefono` y `contacto_emergencia_tel`. | **APROBADO** |
| `CP-14` | Sincronización | Envío de lote a `POST /api/sync/cola-publica` con 1 registro válido y 1 incompatible -> devuelve `sincronizadas: 1, conflictos: 1`. | **APROBADO** |
| `CP-15` | Acceso no autorizado | Operador intentando configurar rangos (`403 FORBIDDEN`) y rol `kits` intentando leer bitácora (`403 FORBIDDEN`). | **APROBADO** |
| `CP-16` | Exportación | Exportación de `lista_general` en `CSV` (con metadato `Generado:`), `XLSX` (`spreadsheetml`) y `PDF` (`application/pdf`) -> HTTP `200`. | **APROBADO** |
| `CP-17` | Imagen promocional | Bloqueada (`409 PROMO_NOT_READY`) sin dorsal definitivo; habilitada (`200`) únicamente al tener dorsal asignado. | **APROBADO** |
| `CP-18` | Auditoría | Consulta a `GET /api/historial` confirma registro `CAMBIAR_CATEGORIA` con usuario, fecha, `valores_antes` y `valores_despues`. | **APROBADO** |

---

## 3. Pruebas unitarias ([reglas.unit.test.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/tests/reglas.unit.test.js))

| Caso unitario | Resultado |
|---|---|
| Normalización de espacios conservando acentos y normalización sin acentos para duplicados | **APROBADO** |
| Limpieza numérica de teléfonos | **APROBADO** |
| Cálculo exacto de edad a fecha de referencia (`RN-03`) | **APROBADO** |
| Formateo de códigos de dorsal (`B-024`, `A-005`) | **APROBADO** |
| Generación y verificación `scrypt` en tiempo constante (`RNF-04`) | **APROBADO** |

---

## 4. Incidencias encontradas y corregidas durante las pruebas

| ID | Incidencia detectada | Causa raíz | Corrección aplicada | Verificación posterior |
|---|---|---|---|---|
| `INC-01` | `POST /api/sync/cola-publica` respondía `401 UNAUTHORIZED` al sincronizar solicitudes públicas sin sesión. | En [app.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/src/app.js), `adminRoutes` (que usa `router.use(authenticateJWT)`) estaba montado en `/api` antes que `reporteSyncRoutes`, interceptando la ruta pública `/api/sync/cola-publica`. | Se montó `reporteSyncRoutes` antes de `adminRoutes` en [app.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/src/app.js), manteniendo `authenticateJWT` explícito en todas las rutas protegidas de `reporteSyncRoutes`. | Re-ejecución completa: `CP-13 y CP-14` pasó (`19/19` pruebas aprobadas). |
| `INC-02` | Caracteres con acentos y punto medio (`Élite`, `·`) se mostraron mal codificados al importar SQL en consola Windows. | `mysql.exe` en Windows usaba por defecto `cp850`/`latin1` en lugar de `utf8mb4`. | Se agregó `SET NAMES utf8mb4;` en [schema.sql](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/database/schema.sql) y [seed.sql](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/database/seed.sql), `charset: 'utf8mb4'` en [db.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/src/config/db.js) y reimportación con `--default-character-set=utf8mb4`. | Verificado en `/api/public/convocatoria` (`Élite varonil`, `$5,000 · $3,500`). |
