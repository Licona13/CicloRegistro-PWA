-- ============================================================================
-- CICLOREGISTRO PWA - Esquema de Base de Datos Relacional (MySQL / MariaDB)
-- Evento de referencia: 2.º Reto Bike Izúcar 2026
-- ============================================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS cicloregistro_pwa
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cicloregistro_pwa;

-- Desactivar temporalmente FK para recreación limpia en entornos de prueba
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS historial;
DROP TABLE IF EXISTS entregas;
DROP TABLE IF EXISTS comprobantes;
DROP TABLE IF EXISTS pagos;
DROP TABLE IF EXISTS dorsales;
DROP TABLE IF EXISTS inscripciones;
DROP TABLE IF EXISTS configuracion_dorsales;
DROP TABLE IF EXISTS reglas_categoria;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS consentimientos;
DROP TABLE IF EXISTS participantes;
DROP TABLE IF EXISTS equipos;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS eventos;

SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. EVENTOS: Parámetros generales y políticas configurables sin tocar código
-- ----------------------------------------------------------------------------
CREATE TABLE eventos (
  id_evento INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  fecha DATE NOT NULL,
  distancia_km DECIMAL(6,2) NOT NULL DEFAULT 40.00,
  sede VARCHAR(150) NOT NULL,
  hora_entrega_kits VARCHAR(40) NOT NULL,
  hora_salida VARCHAR(40) NOT NULL,
  cuota DECIMAL(10,2) NOT NULL DEFAULT 100.00,
  bolsa_premios DECIMAL(12,2) NOT NULL DEFAULT 50000.00,
  beneficios TEXT NULL,
  fecha_referencia_edad DATE NOT NULL,
  politica_duplicados ENUM('alertar_y_revisar', 'bloquear') NOT NULL DEFAULT 'alertar_y_revisar',
  politica_cupo_agotado ENUM('bloquear', 'lista_espera') NOT NULL DEFAULT 'bloquear',
  admite_menores TINYINT(1) NOT NULL DEFAULT 0,
  requiere_correo_obligatorio TINYINT(1) NOT NULL DEFAULT 1,
  requiere_pago_dorsal TINYINT(1) NOT NULL DEFAULT 1,
  reutilizar_dorsal_cancelado TINYINT(1) NOT NULL DEFAULT 0,
  aviso_version_actual VARCHAR(30) NOT NULL DEFAULT 'v1.0-2026',
  aviso_privacidad_texto TEXT NOT NULL,
  estado ENUM('borrador', 'activo', 'cerrado', 'finalizado') NOT NULL DEFAULT 'activo',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_evento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. USUARIOS: Cuentas administrativas y control de acceso por rol (RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id_usuario INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  correo VARCHAR(150) NOT NULL,
  hash_contrasena VARCHAR(255) NOT NULL,
  rol ENUM('admin', 'operador', 'pagos', 'kits', 'comite') NOT NULL,
  estado ENUM('activo', 'inactivo') NOT NULL DEFAULT 'activo',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario),
  UNIQUE KEY uq_usuarios_correo (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. EQUIPOS: Clubes o equipos ciclistas para estadísticas
-- ----------------------------------------------------------------------------
CREATE TABLE equipos (
  id_equipo INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  nombre_normalizado VARCHAR(120) NOT NULL,
  contacto_opcional VARCHAR(150) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_equipo),
  UNIQUE KEY uq_equipos_nombre_norm (nombre_normalizado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. PARTICIPANTES: Datos personales y de contacto (acceso restringido)
-- ----------------------------------------------------------------------------
CREATE TABLE participantes (
  id_participante INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_equipo INT UNSIGNED NULL,
  nombre VARCHAR(150) NOT NULL,
  nombre_normalizado VARCHAR(150) NOT NULL,
  fecha_nacimiento DATE NOT NULL,
  modalidad ENUM('Varonil', 'Femenil') NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  correo VARCHAR(150) NULL,
  contacto_emergencia_nombre VARCHAR(150) NOT NULL,
  contacto_emergencia_tel VARCHAR(20) NOT NULL,
  tutor_nombre VARCHAR(150) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_participante),
  KEY idx_part_nombre_norm (nombre_normalizado),
  KEY idx_part_fecha_nac (fecha_nacimiento),
  KEY idx_part_telefono (telefono),
  KEY idx_part_correo (correo),
  CONSTRAINT fk_part_equipo FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. CONSENTIMIENTOS: Evidencia de aceptación del aviso de privacidad
-- ----------------------------------------------------------------------------
CREATE TABLE consentimientos (
  id_consentimiento INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_participante INT UNSIGNED NOT NULL,
  id_evento INT UNSIGNED NOT NULL,
  aviso_version VARCHAR(30) NOT NULL,
  aceptado TINYINT(1) NOT NULL DEFAULT 1,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  evidencia VARCHAR(255) NOT NULL,
  PRIMARY KEY (id_consentimiento),
  KEY idx_cons_participante (id_participante),
  CONSTRAINT fk_cons_participante FOREIGN KEY (id_participante) REFERENCES participantes(id_participante)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_cons_evento FOREIGN KEY (id_evento) REFERENCES eventos(id_evento)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. CATEGORIAS: Catálogo configurable por evento y cupo máximo
-- ----------------------------------------------------------------------------
CREATE TABLE categorias (
  id_categoria INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_evento INT UNSIGNED NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  modalidad ENUM('Varonil', 'Femenil') NOT NULL,
  cupo_maximo INT UNSIGNED NOT NULL,
  premios_referencia VARCHAR(255) NULL,
  estado ENUM('activa', 'inactiva') NOT NULL DEFAULT 'activa',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_categoria),
  UNIQUE KEY uq_categoria_evento_nombre (id_evento, nombre),
  CONSTRAINT fk_cat_evento FOREIGN KEY (id_evento) REFERENCES eventos(id_evento)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. REGLAS_CATEGORIA: Versionado de edades y criterios sin tocar código
-- ----------------------------------------------------------------------------
CREATE TABLE reglas_categoria (
  id_regla INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_categoria INT UNSIGNED NOT NULL,
  fecha_referencia DATE NOT NULL,
  edad_min TINYINT UNSIGNED NOT NULL,
  edad_max TINYINT UNSIGNED NOT NULL,
  condiciones VARCHAR(255) NULL,
  version_regla INT UNSIGNED NOT NULL DEFAULT 1,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_regla),
  KEY idx_regla_cat_activa (id_categoria, activa),
  CONSTRAINT chk_regla_edades CHECK (edad_min <= edad_max),
  CONSTRAINT fk_regla_categoria FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. CONFIGURACION_DORSALES: Prefijos e intervalos numéricos por categoría
-- ----------------------------------------------------------------------------
CREATE TABLE configuracion_dorsales (
  id_config INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_evento INT UNSIGNED NOT NULL,
  id_categoria INT UNSIGNED NOT NULL,
  prefijo VARCHAR(10) NOT NULL,
  numero_inicial INT UNSIGNED NOT NULL,
  numero_final INT UNSIGNED NOT NULL,
  digitos_relleno TINYINT UNSIGNED NOT NULL DEFAULT 3,
  estado ENUM('activo', 'inactivo') NOT NULL DEFAULT 'activo',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_config),
  KEY idx_cfg_evento_prefijo (id_evento, prefijo, estado),
  KEY idx_cfg_categoria (id_categoria, estado),
  CONSTRAINT chk_cfg_rango CHECK (numero_inicial >= 1 AND numero_inicial <= numero_final),
  CONSTRAINT fk_cfg_evento FOREIGN KEY (id_evento) REFERENCES eventos(id_evento)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cfg_categoria FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. INSCRIPCIONES: Solicitud y ciclo de vida del participante en un evento
-- ----------------------------------------------------------------------------
CREATE TABLE inscripciones (
  id_inscripcion INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_evento INT UNSIGNED NOT NULL,
  id_participante INT UNSIGNED NOT NULL,
  id_categoria INT UNSIGNED NOT NULL,
  folio VARCHAR(30) NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM(
    'borrador',
    'solicitud_recibida',
    'en_revision',
    'pendiente_de_pago',
    'pago_validado',
    'confirmada',
    'dorsal_asignado',
    'kit_entregado',
    'cancelada',
    'rechazada'
  ) NOT NULL DEFAULT 'solicitud_recibida',
  posible_duplicado TINYINT(1) NOT NULL DEFAULT 0,
  excepcion_duplicado_autorizada TINYINT(1) NOT NULL DEFAULT 0,
  en_lista_espera TINYINT(1) NOT NULL DEFAULT 0,
  motivo_estado VARCHAR(255) NULL,
  origen_registro ENUM('web', 'offline_sync', 'admin') NOT NULL DEFAULT 'web',
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_inscripcion),
  UNIQUE KEY uq_inscripcion_folio (folio),
  KEY idx_insc_evento_estado (id_evento, estado),
  KEY idx_insc_categoria_estado (id_categoria, estado),
  KEY idx_insc_participante (id_participante),
  CONSTRAINT fk_insc_evento FOREIGN KEY (id_evento) REFERENCES eventos(id_evento)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_insc_participante FOREIGN KEY (id_participante) REFERENCES participantes(id_participante)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_insc_categoria FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. DORSALES: Asignación única garantizada a nivel de base de datos (RN-07)
-- ----------------------------------------------------------------------------
CREATE TABLE dorsales (
  id_dorsal INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_evento INT UNSIGNED NOT NULL,
  id_inscripcion INT UNSIGNED NULL,
  prefijo VARCHAR(10) NOT NULL,
  numero INT UNSIGNED NOT NULL,
  codigo_dorsal VARCHAR(25) NOT NULL,
  fecha_asignacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('asignado', 'retenido', 'liberado') NOT NULL DEFAULT 'asignado',
  PRIMARY KEY (id_dorsal),
  UNIQUE KEY uq_dorsal_evento_prefijo_num (id_evento, prefijo, numero),
  UNIQUE KEY uq_dorsal_evento_codigo (id_evento, codigo_dorsal),
  UNIQUE KEY uq_dorsal_inscripcion (id_inscripcion),
  CONSTRAINT fk_dorsal_evento FOREIGN KEY (id_evento) REFERENCES eventos(id_evento)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_dorsal_inscripcion FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. PAGOS: Registro administrativo manual y trazabilidad de validación
-- ----------------------------------------------------------------------------
CREATE TABLE pagos (
  id_pago INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_inscripcion INT UNSIGNED NOT NULL,
  importe DECIMAL(10,2) NOT NULL,
  metodo ENUM('efectivo', 'transferencia', 'deposito', 'cortesia', 'otro') NOT NULL DEFAULT 'transferencia',
  referencia VARCHAR(100) NOT NULL,
  estado ENUM('pendiente', 'validado', 'observado', 'rechazado') NOT NULL DEFAULT 'pendiente',
  validado_por INT UNSIGNED NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  observaciones VARCHAR(255) NULL,
  PRIMARY KEY (id_pago),
  KEY idx_pago_inscripcion (id_inscripcion, estado),
  CONSTRAINT fk_pago_inscripcion FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pago_usuario FOREIGN KEY (validado_por) REFERENCES usuarios(id_usuario)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. COMPROBANTES: Registro versionado de comprobantes emitidos
-- ----------------------------------------------------------------------------
CREATE TABLE comprobantes (
  id_comprobante INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_inscripcion INT UNSIGNED NOT NULL,
  folio_comprobante VARCHAR(40) NOT NULL,
  estado_inscripcion_snapshot VARCHAR(40) NOT NULL,
  estado_pago_snapshot VARCHAR(40) NOT NULL,
  codigo_dorsal_snapshot VARCHAR(25) NULL,
  fecha_generacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (id_comprobante),
  UNIQUE KEY uq_comp_folio (folio_comprobante),
  KEY idx_comp_inscripcion (id_inscripcion),
  CONSTRAINT fk_comp_inscripcion FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. ENTREGAS: Control único de entrega de kit y dorsal (CP-12)
-- ----------------------------------------------------------------------------
CREATE TABLE entregas (
  id_entrega INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_inscripcion INT UNSIGNED NOT NULL,
  kit_entregado TINYINT(1) NOT NULL DEFAULT 1,
  dorsal_entregado TINYINT(1) NOT NULL DEFAULT 1,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_usuario INT UNSIGNED NOT NULL,
  observaciones VARCHAR(255) NULL,
  PRIMARY KEY (id_entrega),
  UNIQUE KEY uq_entrega_inscripcion (id_inscripcion),
  CONSTRAINT fk_entrega_inscripcion FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_entrega_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. HISTORIAL: Bitácora obligatoria de auditoría (RN-14 / RF-24)
-- ----------------------------------------------------------------------------
CREATE TABLE historial (
  id_historial BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NULL,
  actor_tipo ENUM('usuario', 'sistema', 'publico') NOT NULL DEFAULT 'usuario',
  entidad VARCHAR(60) NOT NULL,
  id_registro INT UNSIGNED NOT NULL,
  accion VARCHAR(60) NOT NULL,
  valores_antes TEXT NULL,
  valores_despues TEXT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_historial),
  KEY idx_hist_entidad (entidad, id_registro),
  KEY idx_hist_fecha (fecha),
  CONSTRAINT fk_hist_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
