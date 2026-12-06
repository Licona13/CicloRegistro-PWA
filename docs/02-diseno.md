# Etapa 2: Diseño del Sistema — CICLOREGISTRO PWA

**Proyecto:** CICLOREGISTRO PWA (2.º Reto Bike Izúcar 2026)  
**Arquitectura:** Cliente-Servidor por capas (React + Vite PWA · Express API REST · MySQL)  

---

## 1. Arquitectura propuesta por capas

El sistema separa estrictamente la interfaz PWA (que puede operar parcialmente sin red) de la lógica crítica de negocio y persistencia (que garantiza unicidad, cupos y auditoría en el servidor).

```mermaid
flowchart TD
    subgraph Cliente["Capa Cliente - React + Vite PWA"]
        UI["Interfaz Responsive (Portal Público y Panel Admin)"]
        Canvas["Módulo Gráfico (Tarjeta Promocional y Comprobante)"]
        SW["Service Worker (Cache Storage de assets estáticos)"]
        IDB["IndexedDB (Catálogo, Subconjunto autorizado y Cola Offline)"]
    end

    subgraph API["Capa API REST - Node.js + Express"]
        Auth["Autenticación JWT + Middleware RBAC (Mínimo Privilegio)"]
        Val["Validación de Entradas y Normalización"]
    end

    subgraph Negocio["Capa Servicios / Dominio"]
        SInsc["Servicio Inscripciones y Detector de Duplicados"]
        SReg["Motor de Reglas (Edad, Modalidad y Cupos)"]
        SDor["Motor Transaccional de Dorsales"]
        SPago["Servicio Pagos Manuales y Entregas"]
        SRep["Generador de Reportes (PDF / XLSX / CSV)"]
        SAud["Servicio de Bitácora / Auditoría"]
    end

    subgraph Datos["Capa Persistencia - MySQL (XAMPP)"]
        DB[("Base de Datos Relacional (InnoDB + Transacciones + UNIQUE)")]
    end

    UI --> Auth
    UI --> SW
    UI --> IDB
    UI --> Canvas
    Auth --> Val
    Val --> SInsc
    Val --> SReg
    Val --> SDor
    Val --> SPago
    Val --> SRep
    SInsc --> SAud
    SReg --> SAud
    SDor --> SAud
    SPago --> SAud
    SInsc --> DB
    SReg --> DB
    SDor --> DB
    SPago --> DB
    SRep --> DB
    SAud --> DB
```

### Responsabilidades por capa
1. **Frontend PWA (`React + Vite`):** Formularios con validación inmediata, indicador de conectividad (`Online` / `Offline`), manejo de sesión JWT, generación visual de comprobante imprimible y pieza promocional vertical en `<canvas>`.
2. **Capa Offline (`Service Worker + IndexedDB`):** Cachea el *App Shell* (HTML, JS, CSS, iconos) y la convocatoria pública. Para usuarios autenticados (`admin`, `operador`, `kits`), guarda únicamente el subconjunto mínimo operativo (sin exponer teléfonos ni contactos de emergencia en la vista offline) y encola solicitudes creadas sin red para sincronización posterior.
3. **API REST (`Express`):** Expone endpoints JSON protegidos por JWT y autorización por rol en backend (`RN-06`, `RNF-04`). Nunca confía en validaciones solo de interfaz.
4. **Servicios de Dominio:** Implementan las reglas `RN-01` a `RN-15`, incluyendo transacciones atómicas (`START TRANSACTION` / `COMMIT` / `ROLLBACK`) y registro en `historial`.
5. **Base de Datos (`MySQL InnoDB`):** Garantiza integridad referencial, bloqueo pesimista (`SELECT ... FOR UPDATE`) y restricciones `UNIQUE`.

---

## 2. Ciclo de vida y estados de inscripción

El diseño separa el **estado del ciclo de inscripción** del **estado de pago**, evitando ambigüedades como confundir *"Solicitud recibida"* con *"Confirmada"* o *"Pagada"* (`RN-12`).

```mermaid
stateDiagram-v2
    [*] --> Borrador : Inicia captura
    Borrador --> SolicitudRecibida : Envía formulario válido
    SolicitudRecibida --> EnRevision : Operador toma solicitud / alerta duplicado
    SolicitudRecibida --> Rechazada : Datos inválidos o duplicado rechazado
    EnRevision --> Rechazada : No cumple reglamento o duplicado
    EnRevision --> PendienteDePago : Elegibilidad aprobada
    PendienteDePago --> PagoValidado : Responsable registra pago validado
    PagoValidado --> Confirmada : Sistema/Operador confirma cupo disponible
    Confirmada --> DorsalAsignado : Motor transaccional asigna dorsal único
    DorsalAsignado --> KitEntregado : Operador de kits registra entrega única
    SolicitudRecibida --> Cancelada : Cancelación solicitada
    PendienteDePago --> Cancelada : Cancelación solicitada
    Confirmada --> Cancelada : Cancelación autorizada
    DorsalAsignado --> Cancelada : Cancelación (dorsal pasa a retenido)
```

---

## 3. Casos de uso principales (`CU-01` a `CU-12`)

| ID | Caso de uso | Actor principal | Precondiciones | Flujo principal resumido | Flujos alternos / excepciones |
|---|---|---|---|---|---|
| `CU-01` | Consultar convocatoria | Participante | Ninguna (funciona online y offline si ya se cacheó) | Abre el portal público, ve datos del evento, beneficios, categorías, premios referenciales y aviso de privacidad. | Sin conexión por primera vez: muestra pantalla de contingencia. |
| `CU-02` | Registrar inscripción | Participante | Evento activo; aviso de privacidad aceptado | Captura datos personales, club, categoría y emergencia. Sistema calcula edad a `fecha_referencia`, valida modalidad, revisa duplicados y cupo, genera `folio` único y estado `solicitud_recibida`. | Campos faltantes: bloquea envío (`CP-02`). Posible duplicado: marca alerta o bloquea según política (`CP-03`). Offline: guarda en cola `pendiente_sincronizar`. |
| `CU-03` | Revisar solicitud | Operador / Admin | Sesión con rol `operador` o `admin` | Consulta bandeja de solicitudes y alertas de duplicidad; valida edad/categoría o corrige datos registrando auditoría; pasa a `pendiente_de_pago` o `rechazada`. | Cambio de categoría: verifica cupo y compatibilidad (`RN-10`, `CP-10`). |
| `CU-04` | Configurar categoría | Administrador | Sesión con rol `admin` | Crea o edita categoría, modalidad, `edad_min`, `edad_max`, `fecha_referencia`, `cupo_maximo` y estado. Guarda versión en `reglas_categoria` y bitácora. | Operador sin permiso intenta editar: HTTP `403 Forbidden` (`CP-15`). |
| `CU-05` | Configurar dorsales | Administrador | Categoría existente; sesión `admin` | Define prefijo (ej. `B`), `numero_inicial` y `numero_final` (ej. `1` a `80`). Sistema valida `inicial <= final` y que no haya traslapes en el mismo evento con mismo prefijo o códigos. | `inicial > final` (`CP-06`) o rango traslapado (`CP-07`): rechaza y explica conflicto. |
| `CU-06` | Asignar dorsal | Sistema / Operador / Admin | Conexión activa; inscripción elegible y confirmada (y pago validado si aplica) | Inicia transacción SQL, bloquea configuración/rango, busca siguiente número libre dentro del rango activo, inserta en `dorsales`, actualiza estado a `dorsal_asignado` y audita. | Concurrencia en último dorsal (`CP-09`): solo 1 transacción gana; la otra recibe `409 Conflict`. Offline: botón bloqueado. |
| `CU-07` | Registrar pago | Responsable de pagos / Admin | Conexión activa; inscripción no cancelada/rechazada | Captura monto, método, referencia manual y fecha; marca pago como `validado` o `observado` con `validado_por` y auditoría. | Pago ya validado: exige motivo y permiso `admin` para modificar (`RN-14`). |
| `CU-08` | Generar comprobante | Sistema / Participante | Folio existente y verificación válida | Muestra vista imprimible/PDF con identidad del evento, folio, nombre, categoría, **estado de inscripción**, **estado de pago**, dorsal (o "Pendiente") y nota aclaratoria. | Pago pendiente (`CP-11`): el comprobante muestra explícitamente `Pago: Pendiente`. |
| `CU-09` | Registrar entrega | Operador de kits / Admin | Conexión activa; dorsal asignado | Busca por folio/nombre/dorsal, verifica elegibilidad e identidad, registra entrega de kit y dorsal con fecha y usuario responsable. | Intento de doble entrega (`CP-12`): sistema bloquea y solo permite corrección auditada por `admin`. |
| `CU-10` | Generar reporte | Comité / Admin / Pagos | Sesión autorizada según tipo de reporte | Aplica filtros (categoría, estado, equipo, rango, fechas), muestra vista previa con fecha/hora y filtros aplicados (`RN-15`) y exporta a `PDF` o `XLSX`/`CSV`. | Sin permisos para bitácora o datos de contacto: oculta columnas sensibles o devuelve `403`. |
| `CU-11` | Consultar offline | Usuario autorizado / Participante | Visita previa online con caché/sincronización | Al perder red, Service Worker sirve la app y la UI lee el subconjunto autorizado en IndexedDB mostrando banner `Modo sin conexión` y fecha de última sincronización. | Intento de asignar dorsal/validar pago/cambiar cupo offline: deshabilitado con aviso claro. |
| `CU-12` | Generar imagen promocional | Participante / Operador | Inscripción en estado `dorsal_asignado` o `kit_entregado` | Carga fotografía (opcional/autorizada o avatar demo), toma nombre, categoría, modalidad, dorsal definitivo y datos del evento; renderiza pieza vertical roja/negra/dorada descargable en PNG. | Sin dorsal asignado (`CP-17`): bloquea emisión definitiva; solo permite vista previa marcada como "BORRADOR NO OFICIAL". |

---

## 4. Diagramas de flujo y secuencia de procesos críticos

### 4.1 Flujo de inscripción, validación de edad, duplicidad y cupos

```mermaid
flowchart TD
    Start(["Inicio: Participante abre formulario"]) --> Fill["Captura datos y acepta aviso"]
    Fill --> ValClient{"Campos obligatorios y formato OK?"}
    ValClient -- No --> ErrClient["Mostrar errores en campo"] --> Fill
    ValClient -- Si --> NetCheck{"Hay conexión?"}
    NetCheck -- No --> Queue["Guardar en IndexedDB cola_pendientes con estado Pendiente de sincronizar"] --> EndOffline(["Fin temporal offline"])
    NetCheck -- Si --> SendAPI["POST /api/public/inscripciones"]
    SendAPI --> CalcAge["Backend calcula edad a fecha_referencia"]
    CalcAge --> CheckCat{"Edad y modalidad cumplen regla de categoría?"}
    CheckCat -- No --> RejectCat["Rechaza con detalle de incompatibilidad (CP-04)"]
    CheckCat -- Si --> CheckDup{"Posible duplicado en mismo evento?"}
    CheckDup -- Si --> PolicyDup{"Política de duplicados"}
    PolicyDup -- Bloquear --> RejectDup["HTTP 409: Persona ya registrada"]
    PolicyDup -- Alertar --> FlagDup["Marca alerta posible_duplicado = true"]
    CheckDup -- No --> CheckCap
    FlagDup --> CheckCap{"Cupo disponible en categoría?"}
    CheckCap -- No --> PolicyCap{"Admite lista de espera?"}
    PolicyCap -- No --> RejectCap["HTTP 409: Cupo agotado (CP-05)"]
    PolicyCap -- Si --> SaveWait["Guarda solicitud con marca lista_espera"]
    CheckCap -- Si --> SaveOK["Genera folio único, guarda en MySQL y registra auditoría"]
    SaveOK --> Resp(["Devuelve folio y estado Solicitud recibida"])
```

### 4.2 Flujo de configuración de categorías y rangos de dorsales

```mermaid
flowchart TD
    A(["Admin abre Configuración de Dorsales"]) --> B["Selecciona categoría e ingresa prefijo, inicio y fin"]
    B --> C{"inicio <= fin y ambos > 0?"}
    C -- No --> D["Error: Rango inválido (CP-06)"]
    C -- Si --> E["Backend consulta rangos activos del mismo evento y prefijo"]
    E --> F{"Existe traslape: nuevo_inicio <= fin_existente AND nuevo_fin >= inicio_existente?"}
    F -- Si --> G["HTTP 409: Rango conflictivo con categoría existente (CP-07)"]
    F -- No --> H["Guarda configuración en transacción y registra en historial"]
    H --> I(["Rango activo disponible para el motor de dorsales"])
```

### 4.3 Secuencia de asignación concurrente de dorsales (sin colisiones — `CP-09`)

Este diagrama ilustra cómo dos operadores solicitando simultáneamente el **último dorsal disponible** (`B-080`) quedan serializados por la base de datos:

```mermaid
sequenceDiagram
    participant Op1 as Operador 1
    participant Op2 as Operador 2
    participant API as Backend Express
    participant DB as MySQL (InnoDB)

    Op1->>API: POST /dorsales/asignar (Inscripción #101)
    Op2->>API: POST /dorsales/asignar (Inscripción #102)
    API->>DB: TX1: START TRANSACTION
    API->>DB: TX2: START TRANSACTION
    API->>DB: TX1: SELECT * FROM configuracion_dorsales WHERE id_categoria=2 FOR UPDATE
    Note over DB: TX1 adquiere bloqueo de fila sobre el rango B
    API->>DB: TX2: SELECT * FROM configuracion_dorsales WHERE id_categoria=2 FOR UPDATE
    Note over DB: TX2 queda en espera hasta que TX1 termine
    DB-->>API: TX1 obtiene rango B-001..B-080 y ocupados hasta B-079
    API->>DB: TX1: INSERT INTO dorsales (prefijo='B', numero=80, codigo='B-080')
    API->>DB: TX1: UPDATE inscripciones SET estado='dorsal_asignado' + INSERT historial
    API->>DB: TX1: COMMIT
    DB-->>Op1: 200 OK - Dorsal B-080 asignado
    Note over DB: TX2 se desbloquea y lee estado actualizado
    DB-->>API: TX2 ve B-001..B-080 todos ocupados
    API->>DB: TX2: ROLLBACK
    API-->>Op2: 409 Conflict - Rango de dorsales agotado para la categoría
```

### 4.4 Flujo de sincronización offline al recuperar conexión (`CP-13`, `CP-14`)

```mermaid
flowchart TD
    A(["Evento navigator.onLine detectado"]) --> B["Leer cola_pendientes en IndexedDB"]
    B --> C{"Hay operaciones pendientes?"}
    C -- No --> D["Actualizar cache autorizado desde GET /api/sync/snapshot"]
    C -- Si --> E["Enviar lote a POST /api/sync/cola"]
    E --> F["Backend revalida cada registro en transacción"]
    F --> G{"Válido, sin duplicado bloqueante y con cupo?"}
    G -- Si --> H["Inserta en MySQL, asigna folio oficial y marca sincronizado"]
    G -- No --> I["Rechaza ítem con motivo específico (cupo agotado / duplicado)"]
    H --> J["Actualizar IndexedDB y mostrar resumen al usuario"]
    I --> J
    J --> D
```

---

## 5. Modelo Entidad-Relación (MER)

El modelo cubre las **14 entidades mínimas** especificadas en la sección 15 del documento de referencia:

```mermaid
erDiagram
    EVENTO ||--o{ CATEGORIA : contiene
    EVENTO ||--o{ INSCRIPCION : registra
    EVENTO ||--o{ DORSAL : garantiza_unicidad
    EQUIPO ||--o{ PARTICIPANTE : agrupa
    PARTICIPANTE ||--o{ INSCRIPCION : solicita
    PARTICIPANTE ||--o{ CONSENTIMIENTO : otorga
    CATEGORIA ||--o{ REGLA_CATEGORIA : define
    CATEGORIA ||--o{ CONFIGURACION_DORSAL : usa_rango
    CATEGORIA ||--o{ INSCRIPCION : clasifica
    INSCRIPCION ||--o| DORSAL : recibe
    INSCRIPCION ||--o{ PAGO : tiene
    INSCRIPCION ||--o{ COMPROBANTE : genera
    INSCRIPCION ||--o| ENTREGA : registra
    USUARIO ||--o{ PAGO : valida
    USUARIO ||--o{ ENTREGA : entrega
    USUARIO ||--o{ HISTORIAL : ejecuta

    EVENTO {
        int id_evento PK
        string nombre
        date fecha
        decimal distancia_km
        string sede
        string hora_entrega_kits
        string hora_salida
        decimal cuota
        date fecha_referencia_edad
        string politica_duplicados
        boolean admite_menores
        boolean requiere_pago_dorsal
        boolean reutilizar_dorsal_cancelado
        string estado
    }
    USUARIO {
        int id_usuario PK
        string nombre
        string correo UK
        string hash_contrasena
        string rol
        string estado
    }
    EQUIPO {
        int id_equipo PK
        string nombre
        string nombre_normalizado UK
        string contacto_opcional
    }
    PARTICIPANTE {
        int id_participante PK
        int id_equipo FK
        string nombre
        string nombre_normalizado
        date fecha_nacimiento
        string modalidad
        string telefono
        string correo
        string contacto_emergencia_nombre
        string contacto_emergencia_tel
        string tutor_nombre
    }
    CONSENTIMIENTO {
        int id_consentimiento PK
        int id_participante FK
        string aviso_version
        datetime fecha
        string evidencia
    }
    CATEGORIA {
        int id_categoria PK
        int id_evento FK
        string nombre
        string modalidad
        int cupo_maximo
        string estado
    }
    REGLA_CATEGORIA {
        int id_regla PK
        int id_categoria FK
        date fecha_referencia
        int edad_min
        int edad_max
        string condiciones
        int version_regla
        boolean activa
    }
    CONFIGURACION_DORSAL {
        int id_config PK
        int id_categoria FK
        string prefijo
        int numero_inicial
        int numero_final
        string estado
    }
    INSCRIPCION {
        int id_inscripcion PK
        int id_evento FK
        int id_participante FK
        int id_categoria FK
        string folio UK
        datetime fecha
        string estado
        boolean posible_duplicado
        string motivo_estado
    }
    DORSAL {
        int id_dorsal PK
        int id_inscripcion FK
        int id_evento FK
        string prefijo
        int numero
        string codigo_dorsal UK
        datetime fecha_asignacion
        string estado
    }
    PAGO {
        int id_pago PK
        int id_inscripcion FK
        decimal importe
        string metodo
        string referencia
        string estado
        int validado_por FK
        datetime fecha
    }
    COMPROBANTE {
        int id_comprobante PK
        int id_inscripcion FK
        string folio_comprobante
        datetime fecha_generacion
        int version
    }
    ENTREGA {
        int id_entrega PK
        int id_inscripcion FK
        boolean kit_entregado
        boolean dorsal_entregado
        datetime fecha
        int id_usuario FK
        string observaciones
    }
    HISTORIAL {
        int id_historial PK
        int id_usuario FK
        string entidad
        int id_registro
        string accion
        text valores_antes
        text valores_despues
        datetime fecha
    }
```

---

## 6. Diseño de endpoints de la API REST

| Grupo | Método y ruta | Roles permitidos | Propósito |
|---|---|---|---|
| **Público** | `GET /api/public/convocatoria` | Público | Datos del evento activo, categorías, cupos disponibles y premios |
| | `POST /api/public/inscripciones` | Público | Registrar solicitud con cálculo de edad, duplicidad y folio |
| | `POST /api/public/consulta` | Público | Consultar estado por `folio` + verificación (`fecha_nacimiento`) |
| | `GET /api/public/comprobante/:folio` | Público (verificado) | Datos estructurados del comprobante con estados separados |
| **Auth** | `POST /api/auth/login` | Público | Autenticación y emisión de JWT |
| | `GET /api/auth/me` | Autenticado | Perfil y permisos del usuario actual |
| **Admin / Config** | `GET/PUT /api/evento/:id` | `admin` | Actualizar políticas y `fecha_referencia_edad` |
| | `GET/POST/PUT /api/categorias` | `admin` (GET también `operador`, `comite`) | Administrar categorías, reglas de edad y cupos |
| | `GET/POST/PUT /api/dorsales/config` | `admin` | Configurar prefijos y rangos validando traslapes |
| | `GET/POST/PATCH /api/usuarios` | `admin` | Gestionar cuentas y roles |
| **Operación** | `GET /api/inscripciones` | `admin`, `operador`, `pagos`, `kits`, `comite` | Listar/filtrar participantes (enmascarando datos sensibles según rol) |
| | `PATCH /api/inscripciones/:id/estado` | `admin`, `operador` | Revisar, observar, cambiar categoría o cancelar con auditoría |
| | `POST /api/pagos` | `admin`, `pagos` | Registrar o validar pago manual |
| | `POST /api/dorsales/asignar` | `admin`, `operador` | Asignar siguiente dorsal disponible en transacción atómica |
| | `POST /api/entregas` | `admin`, `kits` | Registrar entrega única de kit y dorsal |
| **Reportes / Sync** | `GET /api/dashboard` | `admin`, `operador`, `pagos`, `kits`, `comite` | Indicadores KPI del evento |
| | `GET /api/reportes/:tipo/export` | Según rol | Exportar `pdf`, `xlsx` o `csv` con encabezado de filtros y fecha |
| | `GET /api/historial` | `admin`, `comite` | Consultar bitácora de auditoría |
| | `GET /api/sync/snapshot` | Autenticado | Descarga controlada para caché IndexedDB offline |
| | `POST /api/sync/cola` | Público / Autenticado | Procesar solicitudes capturadas offline con revalidación |

---

## 7. Diseño de interfaces y navegación (Wireframes estructurales)

### 7.1 Mapa de navegación
- **Área Pública (`/`)**:
  - `/` Convocatoria oficial del evento + beneficios + premios referenciales + botón *"Inscribirme"*.
  - `/inscripcion` Formulario responsive por secciones (Datos personales -> Categoría/Club -> Emergencia y Aviso) con detección de estado de red.
  - `/consulta` Buscador seguro por `Folio + Fecha de nacimiento` -> Tarjeta de estado + Botón *"Ver / Imprimir Comprobante"* + Botón *"Generar Imagen Promocional"* (habilitado solo con dorsal asignado).
- **Área Operativa (`/admin`)**:
  - `/admin/login` Inicio de sesión.
  - `/admin` Tablero de indicadores (KPIs) y alerta de posibles duplicados.
  - `/admin/inscripciones` Tabla filtrable, revisión, cambio de categoría, asignación de dorsal.
  - `/admin/pagos` Registro y validación manual de referencias de pago.
  - `/admin/kits` Vista rápida móvil para escaneo/búsqueda por folio o dorsal y registro de entrega.
  - `/admin/configuracion` Parametrización del evento, categorías, reglas de edad, cupos y rangos de dorsales *(solo `admin`)*.
  - `/admin/reportes` Generación y exportación `PDF` / `XLSX` / `CSV` + Bitácora de auditoría.
  - **Barra superior persistente:** Indicador visual `En línea` (verde) / `Sin conexión` (ámbar) + botón de sincronización y conteo de pendientes en IndexedDB.

### 7.2 Diseño visual de la tarjeta promocional (Anexo B / Sección 18.2)
- **Formato:** Vertical `1080 x 1350 px` (4:5 redes sociales) renderizado en `<canvas>`.
- **Paleta:** Alto contraste deportivo con predominio de **negro (`#0B0D10`)**, **rojo (`#C81E1E`)** y **dorado (`#D4AF37`)**.
- **Elementos:** Logotipo/emblema *2.º Reto Bike Izúcar 2026*, fotografía del ciclista (o silueta/foto demo), nombre deportivo, categoría/modalidad, **dorsal definitivo destacado**, fecha (`29 NOV 2026`), distancia (`40 KM`) y sede (`Zócalo de Izúcar`).
- **Candado de integridad (`CP-17`):** Bloqueado en el servidor y cliente si `estado` no es `dorsal_asignado` o `kit_entregado`.
