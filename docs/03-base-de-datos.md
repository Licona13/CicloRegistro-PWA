# Etapa 3: Base de Datos — CICLOREGISTRO PWA

**Motor elegido:** MySQL / MariaDB (XAMPP local) · Motor transaccional `InnoDB` · Charset `utf8mb4_unicode_ci`  
**Scripts generados:**  
- [schema.sql](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/database/schema.sql)  
- [seed.sql](file:///c:/Users/gaara/Documents/CUATRIMESTRE10/PROFE_SALO/CicloRegistro/database/seed.sql)  

---

## 1. Modelo lógico y decisiones de integridad

La base de datos `cicloregistro_pwa` implementa las **14 entidades mínimas** con integridad referencial estricta (`InnoDB`) para proteger las tres áreas críticas del caso de estudio:

1. **Unicidad de dorsales ante concurrencia (`RN-07`, `CP-08`, `CP-09`):**
   - `UNIQUE KEY uq_dorsal_evento_prefijo_num (id_evento, prefijo, numero)`
   - `UNIQUE KEY uq_dorsal_evento_codigo (id_evento, codigo_dorsal)`
   - `UNIQUE KEY uq_dorsal_inscripcion (id_inscripcion)`
   - Además, el motor de asignación bloquea la configuración del rango con `SELECT ... FOR UPDATE` dentro de una transacción (`START TRANSACTION`), de modo que dos operadores nunca puedan obtener el mismo dorsal.
2. **Prevención de doble entrega de kit (`RN-13`, `CP-12`):**
   - La tabla `entregas` define `UNIQUE KEY uq_entrega_inscripcion (id_inscripcion)`. Es imposible insertar dos entregas para la misma inscripción sin una corrección explícitamente autorizada y auditada.
3. **Parametrización sin modificar código (`RF-07`, `RF-08`, `RF-09`):**
   - Políticas del evento (`fecha_referencia_edad`, `politica_duplicados`, `politica_cupo_agotado`, `admite_menores`, `requiere_pago_dorsal`, `reutilizar_dorsal_cancelado`) residen en `eventos`.
   - Edades por categoría residen versionadas en `reglas_categoria` (`CHECK (edad_min <= edad_max)`).
   - Rangos de dorsales residen en `configuracion_dorsales` (`CHECK (numero_inicial >= 1 AND numero_inicial <= numero_final)`).
4. **Auditoría obligatoria (`RF-24`, `RN-14`, `CP-18`):**
   - La tabla `historial` registra `id_usuario`, `actor_tipo`, `entidad`, `id_registro`, `accion`, `valores_antes`, `valores_despues` y `fecha`.

---

## 2. Diccionario de datos resumido

| Tabla | Llave primaria | Llaves foráneas | Restricciones e índices clave |
|---|---|---|---|
| `eventos` | `id_evento` | — | Políticas configurables por evento |
| `usuarios` | `id_usuario` | — | `UNIQUE (correo)`, `rol` (`admin`, `operador`, `pagos`, `kits`, `comite`) |
| `equipos` | `id_equipo` | — | `UNIQUE (nombre_normalizado)` |
| `participantes` | `id_participante` | `id_equipo -> equipos` | Índices en `nombre_normalizado`, `fecha_nacimiento`, `telefono`, `correo` |
| `consentimientos` | `id_consentimiento` | `id_participante`, `id_evento` | Versiona el aviso aceptado y evidencia |
| `categorias` | `id_categoria` | `id_evento -> eventos` | `UNIQUE (id_evento, nombre)`, `cupo_maximo` |
| `reglas_categoria` | `id_regla` | `id_categoria -> categorias` | `CHECK (edad_min <= edad_max)`, `version_regla` |
| `configuracion_dorsales` | `id_config` | `id_evento`, `id_categoria` | `CHECK (numero_inicial >= 1 AND numero_inicial <= numero_final)` |
| `inscripciones` | `id_inscripcion` | `id_evento`, `id_participante`, `id_categoria` | `UNIQUE (folio)`, `estado`, `posible_duplicado` |
| `dorsales` | `id_dorsal` | `id_evento`, `id_inscripcion` | `UNIQUE (id_evento, prefijo, numero)`, `UNIQUE (id_evento, codigo_dorsal)`, `UNIQUE (id_inscripcion)` |
| `pagos` | `id_pago` | `id_inscripcion`, `validado_por -> usuarios` | Distingue `pendiente`, `validado`, `observado`, `rechazado` |
| `comprobantes` | `id_comprobante` | `id_inscripcion` | `UNIQUE (folio_comprobante)`, snapshot de estados al emitir |
| `entregas` | `id_entrega` | `id_inscripcion`, `id_usuario` | `UNIQUE (id_inscripcion)` |
| `historial` | `id_historial` | `id_usuario` | Índices por `(entidad, id_registro)` y `fecha` |

---

## 3. Usuarios y datos ficticios de prueba (`seed.sql`)

### Cuentas administrativas de demostración
| Usuario | Correo | Contraseña de prueba | Rol |
|---|---|---|---|
| Laura Mendoza | `admin@cicloregistro.local` | `Admin2026!` | `admin` |
| Mateo Rojas | `operador@cicloregistro.local` | `Operador2026!` | `operador` |
| Sofía Herrera | `pagos@cicloregistro.local` | `Pagos2026!` | `pagos` |
| Diego Morales | `kits@cicloregistro.local` | `Kits2026!` | `kits` |
| Comité Organizador | `comite@cicloregistro.local` | `Comite2026!` | `comite` |

*(Todas las contraseñas se almacenan con hash `scrypt` + salt aleatorio de 16 bytes; nunca en texto plano).*

### Participantes ficticios incluidos
El script carga **7 participantes ficticios** (`RBI26-0001` a `RBI26-0007`), incluyendo:
- **Carlos Mendoza** (`RBI26-0001`) con dorsal `B-024` en *Intermedio varonil* (referencia ilustrativa del documento).
- **Cárlos Méndoza** (`RBI26-0006`) marcado como `posible_duplicado = 1` para probar la bandeja de revisión de duplicados (`CP-03`).
- Casos en `kit_entregado`, `confirmada`, `pendiente_de_pago`, `solicitud_recibida` y `cancelada`.

---

## 4. Cómo cargar la base de datos en XAMPP

1. Abre el **Panel de Control de XAMPP** e inicia el servicio **MySQL** (puerto `3306`).
2. Puedes importarlos de cualquiera de estas dos formas:
   - **Opción A (Terminal PowerShell):**
     ```powershell
     C:\xampp\mysql\bin\mysql.exe -u root < database\schema.sql
     C:\xampp\mysql\bin\mysql.exe -u root < database\seed.sql
     ```
   - **Opción B (phpMyAdmin):** Abre `http://localhost/phpmyadmin`, ve a la pestaña **Importar**, sube primero `database/schema.sql` y luego `database/seed.sql`.
