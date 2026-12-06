# Etapa 6 y 7 (Académica): Manuales, Instalación y Guía de Presentación — CICLOREGISTRO PWA

**Proyecto:** CICLOREGISTRO PWA — *2.º Reto Bike Izúcar 2026*  
**Versión:** 1.0 (Prototipo funcional verificable)

---

## Parte I. Manual de Instalación y Configuración

### 1. Requisitos previos
- **Node.js:** v20+ (probado en `v24.13.0`) y `npm`
- **Base de datos:** MySQL 8+ o MariaDB 10.4+ (XAMPP incluido)
- **Navegador moderno:** Chrome, Edge, Firefox o Safari compatible con PWA

### 2. Carga inicial de base de datos (XAMPP MySQL)
1. Abre el **Panel de Control de XAMPP** e inicia el módulo **MySQL** (puerto `3306`).
2. Importa el esquema y datos de prueba respetando codificación `utf8mb4` (para acentos y símbolos):
   ```powershell
   C:\xampp\mysql\bin\mysql.exe --default-character-set=utf8mb4 -u root < database\schema.sql
   C:\xampp\mysql\bin\mysql.exe --default-character-set=utf8mb4 -u root < database\seed.sql
   ```
   *(Alternativa: desde `http://localhost/phpmyadmin`, pestaña **Importar**, subir `database/schema.sql` y después `database/seed.sql`).*

### 3. Configuración del Backend (`backend/`)
1. Instala dependencias (si aún no se han instalado):
   ```powershell
   npm --prefix backend install
   ```
2. Verifica `backend/.env` (puedes partir de `backend/.env.example`):
   ```env
   PORT=3001
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=cicloregistro_pwa
   JWT_SECRET=cicloregistro-izucar-2026-dev-secret-cambiar-en-produccion
   JWT_EXPIRES_IN=12h
   CORS_ORIGIN=http://localhost:5173
   ```
3. Inicia la API REST:
   ```powershell
   npm --prefix backend start
   ```
   El servidor responderá en `http://localhost:3001/api/health`.

### 4. Configuración del Frontend PWA (`frontend/`)
1. Instala dependencias (si aún no se han instalado):
   ```powershell
   npm --prefix frontend install
   ```
2. Modo desarrollo:
   ```powershell
   npm --prefix frontend run dev
   ```
   Abre `http://localhost:5173` en tu navegador.
3. Compilación de producción (para probar Service Worker e instalación PWA en `vite preview` o servidor HTTPS):
   ```powershell
   npm --prefix frontend run build
   npm --prefix frontend run preview
   ```

### 5. Ejecución de pruebas automatizadas
Con MySQL de XAMPP encendido:
```powershell
npm --prefix backend test
```
Ejecuta las 5 pruebas unitarias (`reglas.unit.test.js`) y la suite integral de los 18 escenarios `CP-01` a `CP-18` (`escenarios.test.js`).

---

## Parte II. Manual Técnico

### 1. Estructura del repositorio
```text
CicloRegistro/
├── database/
│   ├── schema.sql                # 14 tablas InnoDB + UNIQUE + CHECK + FK
│   └── seed.sql                  # Evento demo, 5 cuentas staff, 6 categorías, 7 participantes ficticios
├── backend/
│   ├── .env / .env.example
│   ├── src/
│   │   ├── app.js                # Express app, CORS, montaje de rutas y manejador de errores
│   │   ├── server.js             # Arranque HTTP y verificación MySQL
│   │   ├── config/               # db.js (pool + withTransaction), env.js
│   │   ├── middleware/           # auth.js (authenticateJWT, requireRoles)
│   │   ├── utils/                # normalize.js, password.js (scrypt), audit.js (historial)
│   │   ├── services/             # inscripcionService, dorsalService, pagoEntregaService, reporteService, syncService
│   │   └── routes/               # publicRoutes, authRoutes, adminRoutes, operacionRoutes, reporteSyncRoutes
│   └── tests/                    # escenarios.test.js, reglas.unit.test.js
├── frontend/
│   ├── public/
│   │   ├── manifest.webmanifest  # Manifiesto PWA instalable
│   │   ├── sw.js                 # Service Worker (App Shell + fallback offline.html)
│   │   ├── offline.html          # Pantalla de contingencia
│   │   ├── icons/                # icon-192.png, icon-512.png
│   │   └── assets/               # promo-bg.jpg, demo-cyclist.jpg (Anexo B)
│   └── src/
│       ├── lib/                  # api.js, offlineDb.js (IndexedDB), formatters.js
│       ├── context/              # AuthContext.jsx, NetworkContext.jsx
│       ├── components/           # Navbar, StatusBadge, ComprobanteModal, PromoCardGenerator
│       └── pages/                # Vistas públicas y panel administrativo por rol
└── docs/                         # Documentación académica por etapas (01 a 06)
```

### 2. Decisiones clave de seguridad e integridad
- **Contraseñas:** Hash `scrypt` con salt aleatorio de 16 bytes y comparación con `crypto.timingSafeEqual` ([password.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/src/utils/password.js)).
- **Control de acceso:** Middleware `requireRoles([...])` en servidor ([auth.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/src/middleware/auth.js)); nunca depende solo de ocultar botones en UI.
- **Concurrencia en dorsales y cupos:** Bloqueo pesimista `SELECT ... FOR UPDATE` dentro de `withTransaction()` ([db.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/backend/src/config/db.js)) respaldado por `UNIQUE (id_evento, prefijo, numero)` y `UNIQUE (id_evento, codigo_dorsal)` en MySQL.
- **Offline seguro:** El Service Worker ([sw.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/frontend/public/sw.js)) no cachea rutas administrativas sensibles; IndexedDB ([offlineDb.js](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/frontend/src/lib/offlineDb.js)) guarda únicamente el snapshot sanitizado (`/api/sync/snapshot`) y la cola de solicitudes nuevas (`cola_pendientes`) que el servidor revalida al reconectar.

---

## Parte III. Manual de Usuario

### 1. Credenciales de acceso (ambiente académico de prueba)
| Perfil | Correo | Contraseña | Acceso principal |
|---|---|---|---|
| **Administrador principal** | `admin@cicloregistro.local` | `Admin2026!` | Configuración total, usuarios, categorías, rangos, bitácora |
| **Operador de inscripciones** | `operador@cicloregistro.local` | `Operador2026!` | Revisión de solicitudes, duplicados, cambios de categoría y asignación de dorsales |
| **Responsable de pagos** | `pagos@cicloregistro.local` | `Pagos2026!` | Registro/validación manual de pagos y reporte de pagos |
| **Responsable de entrega de kits** | `kits@cicloregistro.local` | `Kits2026!` | Búsqueda rápida y registro único de entrega de kit y dorsal |
| **Comité organizador** | `comite@cicloregistro.local` | `Comite2026!` | Solo lectura: indicadores KPI, reportes y exportaciones |

### 2. Guía rápida por rol
- **Participante (`/`, `/inscripcion`, `/consulta`):**
  1. En **Convocatoria** consulta fecha, ruta, horarios, premios y cupos disponibles.
  2. En **Inscribirme** captura sus datos (el sistema calcula la edad y valida categoría). Si no hay internet, queda guardado como *pendiente de sincronizar*.
  3. En **Mi Folio** ingresa `folio + fecha de nacimiento` (ej. `RBI26-0001` y `1994-05-14`), revisa su estado de inscripción y de pago por separado, imprime su **Comprobante Digital** y, si ya tiene dorsal, genera/descarga su **Tarjeta Promocional PNG** (ajustando foto, zoom y encuadre).
- **Operador (`/admin/inscripciones`):** Filtra por alerta de duplicado o estado, revisa o cambia categoría, asigna el siguiente dorsal disponible con un clic, imprime comprobantes o genera la tarjeta promocional.
- **Pagos (`/admin/pagos`):** Registra referencia bancaria/efectivo y valida manualmente el pago.
- **Entrega de kits (`/admin/kits`):** Busca por folio, nombre o dorsal (ej. `B-024`) y registra la entrega única. En modo sin conexión puede consultar la lista previamente sincronizada.
- **Administrador (`/admin/configuracion`):** Modifica `fecha_referencia_edad`, políticas de duplicados/cupos, edades, cupos, prefijos/rangos de dorsales y crea o activa/desactiva cuentas de usuarios sin tocar el código fuente.
- **Comité (`/admin` y `/admin/reportes`):** Monitorea KPIs y descarga los 7 reportes en `PDF`, `XLSX` o `CSV`.

---

## Parte IV. Guion de Demostración y Defensa (Reto Integrador — Sección 26)

Secuencia sugerida de 7–8 minutos frente al comité evaluador:

1. **Portal móvil y convocatoria (`RF-01`, `RNF-02`):** Mostrar `/` en vista móvil (DevTools responsive) y explicar que los rangos y cupos son parametrizables, no fijos.
2. **Validación de edad y duplicidad (`CP-03`, `CP-04`):** Intentar registrar a un joven de 22 años en *Veteranos 60+* (muestra rechazo con edad calculada) y registrar a una persona con ligera variación de acentos/espacios respecto a `RBI26-0001` (muestra alerta automática de duplicado en `En revisión`).
3. **Parametrización sin tocar código (`CU-04`, `CU-05`, `CP-06`, `CP-07`):** Entrar como `admin` a `/admin/configuracion`, mostrar la edición de `fecha_referencia_edad` y probar crear un rango inválido o traslapado para demostrar la validación del servidor.
4. **Flujo pago -> dorsal -> entrega (`CU-06`, `CU-07`, `CU-09`, `CP-11`, `CP-12`):**
   - Mostrar comprobante con pago pendiente (`RN-12`).
   - Entrar como `pagos` y validar el pago.
   - Entrar como `operador` y asignar el dorsal (explicar bloqueo `FOR UPDATE` + `UNIQUE` para `CP-09`).
   - Entrar como `kits`, registrar la entrega y mostrar que un segundo intento queda bloqueado (`CP-12`).
5. **Tarjeta promocional estilo Anexo B (`CU-12`, `CP-17`):** Mostrar que sin dorsal está bloqueada y con `RBI26-0001` (`B-024`) permite personalizar nombre, encuadrar fotografía y descargar el PNG `1080×1350`.
6. **Operación sin conexión (`CP-13`, `CP-14`):** Activar *Offline* en DevTools -> la barra superior cambia a ámbar -> capturar una inscripción offline (queda en cola IndexedDB sin confirmarse) y consultar lista de kits sincronizada -> volver a *Online* y mostrar la sincronización automática.
7. **Reportes, auditoría y suite de pruebas (`CP-16`, `CP-18`):** Descargar un reporte en `PDF`/`XLSX`, mostrar la tabla de `bitácora` con valores antes/después y ejecutar `npm --prefix backend test` (`19/19` aprobadas).
