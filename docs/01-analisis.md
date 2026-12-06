# Etapa 1: Análisis — CICLOREGISTRO PWA

**Proyecto:** CICLOREGISTRO PWA  
**Evento de referencia:** 2.º Reto Bike Izúcar 2026  
**Stack acordado:** Frontend PWA (React + Vite) · Backend API REST (Node.js + Express) · Base de datos (MySQL / XAMPP)  
**Alcance académico:** Prototipo funcional instalable y demostrable  

---

## 1. Contexto del evento de referencia

| Elemento | Dato anunciado en convocatoria |
|---|---|
| Nombre del evento | 2.º Reto Bike Izúcar 2026 |
| Fecha anunciada | 29 de noviembre de 2026 |
| Distancia anunciada | 40 km |
| Punto de reunión | Zócalo de Izúcar |
| Entrega de kits | 7:00 a. m. del día del evento |
| Banderazo de salida | 8:00 a. m. |
| Cuota de recuperación | $100 MXN |
| Bolsa a repartir | $50,000 MXN |
| Beneficios anunciados | Medalla conmemorativa, pista marcada, hidratación, servicio médico en pista, comida al llegar a la meta y rifa de una bicicleta |

> **Nota de integridad documental:** Los carteles promocionales no definen rangos oficiales de edad, cupos máximos, criterios de validación de pago, política de cancelaciones ni prefijos/rangos oficiales de dorsales. Por regla del caso, **todos estos parámetros serán configurables por el administrador desde la interfaz, sin modificar código fuente**.

---

## 2. Planteamiento del problema

Cuando las inscripciones de una competencia ciclista se reciben por canales dispersos (mensajes, formularios sueltos, hojas de cálculo y transferencias reportadas aparte), el comité organizador enfrenta fallas operativas críticas:

1. **Duplicidad e inconsistencia:** Una misma persona puede registrarse varias veces (incluso con ligeras variaciones en su nombre) o quedar con datos incompletos.
2. **Errores de clasificación y cupo:** Participantes inscritos en categorías que no corresponden a su edad/modalidad o confirmación de lugares por encima del cupo disponible.
3. **Colisión de dorsales:** Dos operadores asignando dorsales manualmente o de forma simultánea pueden repetir un mismo número.
4. **Descontrol entre inscripción, pago y entrega:** Confusión entre "solicitud recibida", "pago validado", "inscripción confirmada" y "kit entregado".
5. **Conectividad limitada en campo:** En el Zócalo o punto de entrega de kits la red puede ser intermitente, impidiendo consultar listas actualizadas si el sistema depende 100 % de conexión continua.

**Problema central:** Ausencia de una plataforma integrada que centralice y controle de manera consistente las inscripciones, categorías, cupos, pagos, dorsales, comprobantes, entrega de kits y reportes del evento, manteniendo integridad transaccional y consulta controlada sin conexión.

---

## 3. Objetivos

### 3.1 Objetivo general
Desarrollar un prototipo funcional de una Aplicación Web Progresiva (**CICLOREGISTRO PWA**) que centralice la gestión de participantes del *2.º Reto Bike Izúcar 2026*, permitiendo registrar solicitudes, validar integridad, administrar categorías y cupos parametrizables, asignar dorsales sin colisiones, controlar estados de inscripción/pago/entrega, generar comprobantes, reportes e imagen promocional, y consultar información autorizada previamente sincronizada sin conexión.

### 3.2 Objetivos específicos
1. Diseñar un portal informativo y formulario de inscripción adaptable a teléfonos, tabletas y computadoras.
2. Implementar validaciones de integridad y detección de posibles inscripciones duplicadas por participante y evento.
3. Permitir al administrador configurar categorías, reglas de edad (con fecha de referencia), cupos, prefijos y rangos numéricos de dorsales sin tocar código.
4. Garantizar la asignación atómica de dorsales disponibles evitando colisiones ante solicitudes simultáneas.
5. Administrar el ciclo completo de estados (solicitud, revisión, pago manual, confirmación, dorsal y entrega de kit) con bitácora de auditoría.
6. Generar comprobantes digitales, listas operativas y reportes exportables en `PDF` y `XLSX/CSV`.
7. Incorporar capacidades PWA: manifiesto instalable, caché de recursos estáticos vía Service Worker, persistencia local autorizada en IndexedDB y cola de operaciones pendientes al recuperar conexión.
8. Generar una plantilla gráfica promocional personalizada (con datos ficticios o fotografía autorizada) únicamente cuando la inscripción esté confirmada y el dorsal asignado.
9. Documentar, probar y demostrar el prototipo frente a los 18 escenarios de prueba definidos.

---

## 4. Alcance del proyecto

### 4.1 Incluye
- Portal público de convocatoria, categorías, premios referenciales e inscripción.
- Panel administrativo con autenticación, sesiones seguras y control de acceso por roles (RBAC).
- Catálogo parametrizable de eventos, categorías, modalidades, reglas de edad y cupos.
- Configuración de prefijos y rangos de dorsales con validación de traslapes.
- Registro y consulta pública segura de participante mediante folio y mecanismo de verificación.
- Detección de duplicidad y cálculo automático de edad respecto a fecha de referencia.
- Registro administrativo manual del estado de pago (sin pasarela bancaria).
- Motor transaccional de asignación de dorsales con restricción `UNIQUE` en base de datos.
- Control trazable de entrega de kit y dorsal (impidiendo doble entrega sin corrección autorizada).
- Generación de comprobante imprimible/PDF, reportes filtrables y exportación `PDF`/`XLSX`/`CSV`.
- PWA instalable, consulta offline controlada y sincronización con resolución de conflictos.
- Generador visual de tarjeta promocional vertical del ciclista.
- Bitácora de auditoría de operaciones sensibles.

### 4.2 No incluye (fuera de alcance en esta versión)
- Cronometraje electrónico, chips RFID o medición oficial de tiempos.
- Seguimiento GPS en tiempo real.
- Cálculo automático de ganadores oficiales o funciones de jueces de carrera.
- Pasarela de pago en línea o conciliación bancaria automática.
- Aplicaciones nativas independientes para Android/iOS.
- Publicación automática directa en redes sociales.

---

## 5. Categorías y reconocimientos publicados (referencia oficial del cartel)

| Modalidad | Categoría | Premios publicados (1.º a 5.º) |
|---|---|---|
| Varonil | Élite varonil | $5,000 · $3,500 · $3,000 · $2,000 · $1,500 |
| Varonil | Intermedio varonil | $3,000 · $2,500 · $2,000 · $1,500 · $1,000 |
| Varonil | Principiante varonil | $1,800 · $1,300 · $900 · $700 · $500 |
| Varonil | Veteranos varonil 60+ | $1,000 · $700 · $500 · $300 · $200 |
| Femenil | Intermedio femenil | $3,000 · $2,500 · $2,000 · $1,500 · $1,000 |
| Femenil | Principiante femenil | $1,800 · $1,300 · $900 · $700 · $500 |

**Reconocimientos especiales:** Ciclista más veterano, Ciclista más veterana, Ciclista más joven hombre, Ciclista más joven mujer y Equipo más numeroso.  
*(Los rangos de edad, cupos y prefijos de dorsales iniciales cargados en pruebas serán marcados explícitamente como **datos demostrativos sujetos a aprobación del comité**).*

---

## 6. Actores y perfiles de usuario (principio de mínimo privilegio)

| Actor | Rol técnico (`rol`) | Responsabilidades y permisos | Restricciones clave |
|---|---|---|---|
| **Participante** | `publico` (sin login) | Consultar convocatoria, registrarse, consultar estado por folio + código/fecha de verificación, descargar comprobante y generar imagen promocional si ya tiene dorsal. | No ve datos de otros participantes ni puede modificar estados. |
| **Administrador principal** | `admin` | Configurar evento, categorías, reglas de edad, fecha de referencia, cupos, rangos de dorsales, usuarios/roles; autorizar cambios excepcionales y ver bitácora completa. | Toda acción sensible queda auditada. |
| **Operador de inscripciones** | `operador` | Revisar solicitudes recibidas, evaluar alertas de duplicidad, corregir datos con trazabilidad, actualizar estado de revisión y consultar participantes. | **No** puede modificar reglas, cupos, rangos de dorsales ni gestionar usuarios. |
| **Responsable de pagos** | `pagos` | Registrar y validar manualmente referencias/estados de pago; consultar reportes de pagos. | **No** modifica categorías/rangos ni registra entrega de kits. |
| **Responsable de entrega de kits** | `kits` | Buscar participantes por folio, nombre o dorsal; verificar elegibilidad y registrar entrega única de kit/dorsal. | **No** altera pagos ni reglas del evento. |
| **Comité organizador** | `comite` | Consultar indicadores del panel, listas autorizadas y reportes exportables (`PDF`/`XLSX`). | Solo lectura; no modifica registros operativos. |

---

## 7. Datos requeridos en la inscripción

| Campo | Tipo / Validación | Regla de tratamiento |
|---|---|---|
| Nombre completo | Texto obligatorio | Normalizar espacios múltiples y conservar acentos para mostrar; generar versión normalizada sin acentos/mayúsculas para detección de duplicados. |
| Fecha de nacimiento | Fecha obligatoria | Calcula edad exacta a la `fecha_referencia` configurada en el evento/regla. |
| Sexo / modalidad | Catálogo obligatorio (`Varonil` / `Femenil`) | Debe coincidir con la modalidad de la categoría solicitada. |
| Teléfono | Texto numérico validado (10–15 dígitos) | Limpiar guiones/espacios; no asumir código internacional único; exposición restringida. |
| Correo electrónico | Email válido (obligatoriedad parametrizable) | Uso restringido; ayuda en detección de duplicados y verificación de consulta. |
| Club o equipo | Texto / catálogo opcional | Normalizar nombre para estadísticas de equipos ("Equipo más numeroso"). |
| Categoría solicitada | Catálogo activo del evento | Validada contra edad y modalidad; la confirmación definitiva depende del comité/reglas. |
| Contacto de emergencia | Nombre y teléfono | Acceso restringido únicamente a personal autorizado (`admin`, `operador`, `kits`). |
| Aceptación de aviso | Booleano obligatorio + versión de aviso | Guarda marca de tiempo y versión exacta del aviso de privacidad aceptado. |
| Autorización de tutor (si aplica menor) | Condicional parametrizable | Si el evento admite menores (`edad < 18`), exige nombre de padre/madre/tutor y consentimiento. |

---

## 8. Matriz de requerimientos

### 8.1 Requerimientos funcionales (`RF`)

| ID | Requerimiento | Prioridad | Módulo |
|---|---|---|---|
| `RF-01` | Consultar convocatoria (fecha, distancia, sede, horarios, cuota, beneficios, premios) | Alta | Portal Público |
| `RF-02` | Registrar solicitud de participante con campos configurados | Alta | Portal Público |
| `RF-03` | Validar campos obligatorios y formatos en frontend y backend | Alta | Transversal |
| `RF-04` | Detectar posible duplicidad por evento (nombre normalizado + fecha nac. / teléfono / correo) | Alta | Inscripciones |
| `RF-05` | Calcular edad a la fecha de referencia configurada por el comité | Alta | Reglas |
| `RF-06` | Validar elegibilidad de categoría por edad y modalidad, señalando inconsistencias | Alta | Reglas |
| `RF-07` | Crear, editar, activar y desactivar categorías y sus reglas sin tocar código | Alta | Administración |
| `RF-08` | Definir cupo total por categoría y consultar ocupación en tiempo real | Alta | Administración |
| `RF-09` | Configurar prefijo/letra, número inicial y final de dorsales por categoría (sin traslapes) | Alta | Dorsales |
| `RF-10` | Asignar el siguiente dorsal disponible a una inscripción elegible y confirmada | Alta | Dorsales |
| `RF-11` | Garantizar unicidad de dorsal mediante transacción atómica y restricción `UNIQUE` en BD | Crítica | Dorsales |
| `RF-12` | Consultar y actualizar estados del ciclo de inscripción con auditoría | Alta | Inscripciones |
| `RF-13` | Registrar referencia y estado de pago manualmente | Alta | Pagos |
| `RF-14` | Generar comprobante imprimible/PDF con folio, estado de inscripción, estado de pago y dorsal | Alta | Comprobantes |
| `RF-15` | Permitir consulta pública segura por folio + verificación (ej. fecha de nacimiento o últimos 4 dígitos) | Alta | Portal Público |
| `RF-16` | Filtrar listas operativas por categoría, estado, dorsal o equipo | Media | Reportes |
| `RF-17` | Mostrar indicadores y estadísticas en panel administrativo | Media | Panel Admin |
| `RF-18` | Exportar listas y reportes a `XLSX`/`CSV` y `PDF` según rol | Media | Reportes |
| `RF-19` | Registrar entrega de kit y dorsal con fecha, hora y usuario responsable evitando duplicados | Alta | Entrega Kits |
| `RF-20` | Gestionar cuentas administrativas y asignar roles | Alta | Seguridad |
| `RF-21` | Consultar datos mínimos autorizados previamente sincronizados en modo offline | Alta | PWA / Offline |
| `RF-22` | Encolar operaciones permitidas sin conexión y sincronizar con validación del servidor al reconectar | Alta | PWA / Offline |
| `RF-23` | Generar imagen promocional vertical personalizada solo si la inscripción está confirmada y con dorsal | Media | Módulo Gráfico |
| `RF-24` | Registrar en bitácora de auditoría usuario, fecha, acción, valor anterior y valor nuevo | Crítica | Auditoría |

### 8.2 Requerimientos no funcionales (`RNF`)

| ID | Atributo | Implementación concreta en el prototipo |
|---|---|---|
| `RNF-01` | Usabilidad | Interfaz clara por pasos, mensajes de error específicos y badges de estado inequívocos. |
| `RNF-02` | Adaptabilidad | Diseño *mobile-first* responsive para móvil, tableta y escritorio. |
| `RNF-03` | Rendimiento | Índices en BD sobre `folio`, `id_evento`, `id_categoria`; respuestas API rápidas y medibles. |
| `RNF-04` | Seguridad | Contraseñas con `bcrypt`/`scrypt`, tokens JWT con expiración, verificación de rol en backend y preparación HTTPS. |
| `RNF-05` | Privacidad | Ocultamiento de teléfono/correo/emergencia en vistas públicas y en caché offline; aviso de privacidad versionado. |
| `RNF-06` | Integridad | Llaves foráneas (`ON DELETE RESTRICT`), `UNIQUE(id_evento, prefijo, numero)`, transacciones SQL (`START TRANSACTION` + `FOR UPDATE`). |
| `RNF-07` | Disponibilidad | Indicador permanente de estado de red (`En línea` / `Sin conexión`), última sincronización y bloqueo explícito de acciones críticas offline. |
| `RNF-08` | Compatibilidad | Navegadores modernos Chromium/Edge/Firefox/Safari compatibles con Service Worker e IndexedDB. |
| `RNF-09` | Instalabilidad | `manifest.webmanifest` válido, iconos `192x192` y `512x512`, `display: standalone`, colores del tema. |
| `RNF-10` | Offline | Cache Storage para shell estático y IndexedDB para subconjunto autorizado + cola de sincronización. |
| `RNF-11` | Mantenibilidad | Arquitectura separada (`frontend/`, `backend/`, `database/`, `docs/`), código modular y control de versiones Git. |
| `RNF-12` | Accesibilidad | Etiquetas `<label>` asociadas, contraste WCAG AA, foco visible y navegación por teclado. |

---

## 9. Reglas de negocio (`RN-01` a `RN-15`)

| ID | Regla | Cómo la garantiza el sistema |
|---|---|---|
| `RN-01` | Una inscripción activa por persona y evento, salvo excepción autorizada. | Detección de duplicados; si hay coincidencia exacta o probable, marca alerta de revisión o bloquea según política del evento; solo `admin` puede autorizar excepción documentada en bitácora. |
| `RN-02` | Campos obligatorios completos antes de enviar solicitud. | Validación en UI y rechazo HTTP `400` en backend si faltan datos o consentimiento. |
| `RN-03` | Edad calculada con fecha de nacimiento y fecha de referencia configurada. | Función pura compartida usando `fecha_referencia` del evento/regla (ej. día del evento `2026-11-29` o `2026-12-31`, configurable). |
| `RN-04` | Rangos de edad y elegibilidad configurables según reglamento. | Tabla `reglas_categoria` editable por `admin` sin cambios en código. |
| `RN-05` | No aceptar nuevas confirmaciones al alcanzar el cupo, salvo ampliación autorizada. | Conteo transaccional de inscripciones ocupando cupo (`confirmada`, `dorsal_asignado`, `kit_entregado`) vs `cupo_maximo` con bloqueo de fila. |
| `RN-06` | Solo roles autorizados modifican categorías, cupos y dorsales. | Middleware `requireRole(['admin'])` en rutas administrativas sensibles. |
| `RN-07` | Un dorsal asignado es único dentro del evento. | Restricción `UNIQUE (id_evento, codigo_dorsal)` y `UNIQUE (id_evento, prefijo, numero)` en MySQL. |
| `RN-08` | El dorsal debe pertenecer al rango activo de su categoría. | Validación contra `configuracion_dorsales` activa (`numero BETWEEN numero_inicial AND numero_final`). |
| `RN-09` | Asignación definitiva requiere conexión al servidor y transacción atómica. | Operación estrictamente en línea; bloqueada en UI offline y rechazada sin sesión válida. |
| `RN-10` | Cambio de categoría debe revisar cupo destino y dorsal anterior. | Transacción verifica cupo en nueva categoría; si el dorsal previo es incompatible con el nuevo rango, lo revoca/marca `liberado_por_cambio` o exige reasignación auditada. |
| `RN-11` | Cancelación no libera ni reutiliza automáticamente un dorsal sin política y autorización. | Al cancelar, el dorsal pasa a estado `retenido`; solo se libera para reasignación si la política del evento lo permite y un `admin` lo autoriza en bitácora. |
| `RN-12` | Comprobante distingue solicitud recibida, inscripción confirmada y pago validado. | El comprobante imprime ambos estados por separado (`estado_inscripcion` y `estado_pago`) + nota legal de no sustitución de requisitos oficiales. |
| `RN-13` | Entrega de kit/dorsal solo a participantes elegibles. | El backend exige estado `dorsal_asignado` (y pago validado si la regla lo exige) antes de registrar entrega. |
| `RN-14` | Toda modificación sensible registra usuario, fecha, valor anterior y nuevo. | Inserción obligatoria en tabla `historial` dentro de la misma transacción. |
| `RN-15` | Reportes indican fecha/hora de generación y filtros aplicados. | Encabezado automático en vistas, PDF y metadatos de exportación XLSX/CSV. |

---

## 10. Respuesta a las 12 preguntas de análisis y decisiones parametrizables (Sección 27)

1. **¿Qué información debe solicitarse antes de aceptar una inscripción y por qué?**  
   Nombre completo, fecha de nacimiento (calcular edad/categoría), modalidad/sexo (elegibilidad), teléfono y correo (contacto y detección de duplicados), club/equipo (estadística de equipo más numeroso), contacto de emergencia (seguridad médica en ruta) y aceptación del aviso de privacidad (cumplimiento legal).
2. **¿Cómo detectar duplicados si el participante escribe su nombre distinto?**  
   Normalizando el texto (minúsculas, sin acentos, sin espacios extra, quitando conectores comunes) y combinando señales: coincidencia exacta de `(nombre_normalizado + fecha_nacimiento)` o coincidencia parcial/Fonética junto con `telefono` o `correo` dentro del mismo `id_evento`. Los casos probables generan una bandera `posible_duplicado` para revisión humana.
3. **¿Qué fecha debe utilizarse para calcular la edad y quién debe autorizarla?**  
   Debe ser un parámetro `fecha_referencia_edad` configurable por evento/regla (por ejemplo, la fecha del evento `2026-11-29` o fin de año `2026-12-31`), autorizado exclusivamente por el `Administrador principal` según lo que indique el comité.
4. **¿Cómo se modelan categorías y reglas para cambiar entre ediciones?**  
   Separando `eventos` -> `categorias` -> `reglas_categoria` (con `version_regla`, `fecha_referencia`, `edad_min`, `edad_max`, `admite_menores`, `requiere_pago_previo`) y `configuracion_dorsales`. Así se puede crear un nuevo evento sin reescribir código.
5. **¿Qué ocurre si el cupo se agota mientras dos usuarios confirman inscripciones?**  
   Al confirmar dentro de una transacción SQL, se bloquea la fila de la categoría (`SELECT ... FOR UPDATE`), se cuentan las plazas ocupadas y solo la primera transacción que encuentra espacio confirma; la segunda recibe un error controlado `409 Conflict` ("Cupo agotado") o pasa a `lista_espera` si el evento tiene habilitada esa política.
6. **¿Cómo se evita que dos operadores asignen el mismo dorsal?**  
   Combinando transacción SQL (`SELECT ... FOR UPDATE` sobre `configuracion_dorsales` / `dorsales` de la categoría) + restricción `UNIQUE (id_evento, prefijo, numero)` en MySQL. La BD actúa como árbitro final ante concurrencia.
7. **¿Qué política aplicar cuando una inscripción se cancela después de recibir dorsal?**  
   Por defecto (`RN-11`), el dorsal queda en estado `retenido` para evitar confusiones con material ya impreso o listas entregadas. Su reutilización queda deshabilitada salvo que la política del evento (`permitir_reutilizacion_dorsal`) esté activa y un `admin` ejecute una liberación auditada.
8. **¿Qué información puede consultarse sin conexión sin exponer datos personales?**  
   Convocatoria pública, categorías/cupos generales, y en sesiones autorizadas (`kits`/`operador`), un subconjunto mínimo en IndexedDB: `folio`, `nombre`, `categoria`, `dorsal`, `estado_inscripcion`, `estado_pago` y `estado_entrega` — **excluyendo** teléfono, correo, fecha de nacimiento exacta y contacto de emergencia.
9. **¿Cómo se resuelven conflictos cuando una operación offline llega al servidor?**  
   Las operaciones críticas (asignar dorsal, validar pago, cambiar cupo) **no se permiten offline**. Solo se encolan pre-registros (solicitudes nuevas) o notas de revisión no destructivas. Al sincronizar, el servidor revalida todo: si mientras tanto se agotó el cupo o se detectó un duplicado, el servidor rechaza la confirmación automática, guarda/marca el conflicto y notifica al usuario en la bandeja de sincronización.
10. **¿Qué datos debe contener un comprobante para no inducir a error?**  
    Identidad del evento, folio único, nombre, categoría, **estado de inscripción explícito**, **estado de pago explícito**, dorsal (o leyenda *"Pendiente de asignación"*), fecha/hora de generación, versión del comprobante y nota aclaratoria de que no sustituye requisitos oficiales ni garantiza salida sin validación final.
11. **¿Qué controles se necesitan para registrar pagos manualmente?**  
    Rol específico (`pagos` o `admin`), captura obligatoria de método/referencia/monto/fecha de pago, prohibición de sobreescribir un pago ya validado sin auditoría (`RN-14`) y trazabilidad de `validado_por`.
12. **¿Cómo asegurar que una imagen promocional no muestre un dorsal provisional como definitivo?**  
    El endpoint/generador verifica en servidor que `estado_inscripcion IN ('dorsal_asignado', 'kit_entregado')` y que exista un registro activo en `dorsales`. Si no se cumple, la interfaz bloquea la generación definitiva (o solo permite una vista previa con marca de agua "BORRADOR DEMOSTRATIVO - SIN DORSAL OFICIAL").

---

## 11. Parámetros configurables que deberá aprobar el comité simulado

Para iniciar las pruebas del prototipo usaremos valores **demostrativos editables** en la base de datos:
- `fecha_referencia_edad`: `2026-11-29` (fecha del evento, modificable por `admin`).
- `politica_duplicados`: `alertar_y_revisar` (alternativa: `bloquear_automatico`).
- `politica_cupo_agotado`: `bloquear` (alternativa: `lista_espera`).
- `admite_menores`: `false` por defecto (si se activa en `true`, habilita captura obligatoria de tutor).
- `requiere_pago_para_dorsal`: `true` (configurable por el comité).
- `permitir_reutilizar_dorsal_cancelado`: `false` por defecto.
- **Categorías y rangos de ejemplo (Tabla sección 12 del PDF):**
  - Élite varonil: `A-001` a `A-050` (cupo 50)
  - Intermedio varonil: `B-001` a `B-080` (cupo 80)
  - Principiante varonil: `C-001` a `C-100` (cupo 100)
  - Veteranos varonil 60+: `D-001` a `D-040` (cupo 40)
  - Intermedio femenil: `E-001` a `E-060` (cupo 60)
  - Principiante femenil: `F-001` a `F-060` (cupo 60)
