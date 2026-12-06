-- ============================================================================
-- CICLOREGISTRO PWA - Datos iniciales y datos ficticios de demostración
-- NOTA: Los rangos de edad, cupos, prefijos y participantes son de prueba
--       y demostración académica. Deben ser aprobados por el comité oficial.
-- ============================================================================

SET NAMES utf8mb4;
USE cicloregistro_pwa;

-- ----------------------------------------------------------------------------
-- 1. Evento de referencia: 2.º Reto Bike Izúcar 2026
-- ----------------------------------------------------------------------------
INSERT INTO eventos (
  id_evento, nombre, fecha, distancia_km, sede, hora_entrega_kits, hora_salida,
  cuota, bolsa_premios, beneficios, fecha_referencia_edad,
  politica_duplicados, politica_cupo_agotado, admite_menores,
  requiere_correo_obligatorio, requiere_pago_dorsal, reutilizar_dorsal_cancelado,
  aviso_version_actual, aviso_privacidad_texto, estado
) VALUES (
  1,
  '2.º Reto Bike Izúcar 2026',
  '2026-11-29',
  40.00,
  'Zócalo de Izúcar',
  '7:00 a. m. del día del evento',
  '8:00 a. m.',
  100.00,
  50000.00,
  'Medalla conmemorativa, pista marcada, hidratación, servicio médico en pista, comida al llegar a la meta y rifa de una bicicleta.',
  '2026-11-29',
  'alertar_y_revisar',
  'bloquear',
  0,
  1,
  1,
  0,
  'v1.0-2026',
  'Proyecto académico CICLOREGISTRO PWA. Los datos capturados en este prototipo son únicamente para demostración operativa del 2.º Reto Bike Izúcar 2026 (nombre, edad, modalidad, contacto, club y contacto de emergencia). Antes de uso real, el comité organizador deberá emitir su aviso definitivo.',
  'activo'
);

-- ----------------------------------------------------------------------------
-- 2. Usuarios administrativos de prueba (contraseñas con hash scrypt)
--    Credenciales demo (solo ambiente académico):
--      admin@cicloregistro.local    / Admin2026!
--      operador@cicloregistro.local / Operador2026!
--      pagos@cicloregistro.local    / Pagos2026!
--      kits@cicloregistro.local     / Kits2026!
--      comite@cicloregistro.local   / Comite2026!
-- ----------------------------------------------------------------------------
INSERT INTO usuarios (id_usuario, nombre, correo, hash_contrasena, rol, estado) VALUES
(1, 'Laura Mendoza (Admin)', 'admin@cicloregistro.local', 'scrypt:253e41bc8e9cddd878fac56700e8a49a:aff056ddbc31e1ac6b8520c2d004ae045f5929a935300411c29a09069a704082db1d733f2aac102025f59a22c5cc45f4d1d1e53cb58e87dabbf892262e3292b5', 'admin', 'activo'),
(2, 'Mateo Rojas (Operador)', 'operador@cicloregistro.local', 'scrypt:dd46683e5c3ed62b81646b5a9c175b42:58a9212d559f8b4efbd10229e8bed4db8d22a6b333486574b5e55337a0eea4c091d1c424526c023d0e4fd457451170df023c47b02cc421ca09f1863167d288e6', 'operador', 'activo'),
(3, 'Sofía Herrera (Pagos)', 'pagos@cicloregistro.local', 'scrypt:56fd8d07e330839870033304c2031172:081f21fbf1df3502b4f68882b225b32240bc9fbbb8cb6431ddff408faf054353805b312664fc9f44971a261085196849d36277c7d1768edf57e06aa43f64aad1', 'pagos', 'activo'),
(4, 'Diego Morales (Kits)', 'kits@cicloregistro.local', 'scrypt:161bdef626bd89fa9c9ceb989fbb1f49:601b42a28e1d681854d4b30caadf471cef4d02da3b6111e6c6e2d72ce2af59f0e967bcc0562e264ab67d3367db73834bb78a06d3c0cfac45984840aaddf832ac', 'kits', 'activo'),
(5, 'Comité Organizador', 'comite@cicloregistro.local', 'scrypt:b6a773c554c93bd550c20b4ee8d9e223:44ef202235b3e75d78fe0c948f15a54e86970d37f322744f5f71dbd6188105e438fb19af3fee7e3e6556d51cf23bee4c92ed7b9440fd8b3584646ccdd97a67a0', 'comite', 'activo');

-- ----------------------------------------------------------------------------
-- 3. Categorías publicadas + Reglas de edad demostrativas + Rangos de ejemplo
-- ----------------------------------------------------------------------------
INSERT INTO categorias (id_categoria, id_evento, nombre, modalidad, cupo_maximo, premios_referencia, estado) VALUES
(1, 1, 'Élite varonil', 'Varonil', 50, '$5,000 · $3,500 · $3,000 · $2,000 · $1,500', 'activa'),
(2, 1, 'Intermedio varonil', 'Varonil', 80, '$3,000 · $2,500 · $2,000 · $1,500 · $1,000', 'activa'),
(3, 1, 'Principiante varonil', 'Varonil', 100, '$1,800 · $1,300 · $900 · $700 · $500', 'activa'),
(4, 1, 'Veteranos varonil 60+', 'Varonil', 40, '$1,000 · $700 · $500 · $300 · $200', 'activa'),
(5, 1, 'Intermedio femenil', 'Femenil', 60, '$3,000 · $2,500 · $2,000 · $1,500 · $1,000', 'activa'),
(6, 1, 'Principiante femenil', 'Femenil', 60, '$1,800 · $1,300 · $900 · $700 · $500', 'activa');

INSERT INTO reglas_categoria (id_categoria, fecha_referencia, edad_min, edad_max, condiciones, version_regla, activa) VALUES
(1, '2026-11-29', 18, 99, 'Rango demostrativo editable por el comité', 1, 1),
(2, '2026-11-29', 18, 59, 'Rango demostrativo editable por el comité', 1, 1),
(3, '2026-11-29', 18, 99, 'Rango demostrativo editable por el comité', 1, 1),
(4, '2026-11-29', 60, 99, 'Edad mínima 60 años a la fecha de referencia', 1, 1),
(5, '2026-11-29', 18, 99, 'Rango demostrativo editable por el comité', 1, 1),
(6, '2026-11-29', 18, 99, 'Rango demostrativo editable por el comité', 1, 1);

INSERT INTO configuracion_dorsales (id_evento, id_categoria, prefijo, numero_inicial, numero_final, digitos_relleno, estado) VALUES
(1, 1, 'A', 1, 50, 3, 'activo'),
(1, 2, 'B', 1, 80, 3, 'activo'),
(1, 3, 'C', 1, 100, 3, 'activo'),
(1, 4, 'D', 1, 40, 3, 'activo'),
(1, 5, 'E', 1, 60, 3, 'activo'),
(1, 6, 'F', 1, 60, 3, 'activo');

-- ----------------------------------------------------------------------------
-- 4. Equipos y participantes ficticios de prueba
-- ----------------------------------------------------------------------------
INSERT INTO equipos (id_equipo, nombre, nombre_normalizado, contacto_opcional) VALUES
(1, 'Bikers Izúcar', 'bikers izucar', NULL),
(2, 'Pedal Sur', 'pedal sur', NULL),
(3, 'Mixteca MTB', 'mixteca mtb', NULL);

INSERT INTO participantes (
  id_participante, id_equipo, nombre, nombre_normalizado, fecha_nacimiento,
  modalidad, telefono, correo, contacto_emergencia_nombre, contacto_emergencia_tel
) VALUES
(1, 1, 'Carlos Mendoza', 'carlos mendoza', '1994-05-14', 'Varonil', '2431000001', 'carlos.demo@ejemplo.test', 'Ana Mendoza', '2431000091'),
(2, 1, 'Valeria Cruz', 'valeria cruz', '1997-08-22', 'Femenil', '2431000002', 'valeria.demo@ejemplo.test', 'Luis Cruz', '2431000092'),
(3, 2, 'Roberto Salazar', 'roberto salazar', '1963-03-10', 'Varonil', '2431000003', 'roberto.demo@ejemplo.test', 'Elena Salazar', '2431000093'),
(4, 3, 'Fernanda León', 'fernanda leon', '2001-11-02', 'Femenil', '2431000004', 'fernanda.demo@ejemplo.test', 'Jorge León', '2431000094'),
(5, 2, 'Héctor Ramírez', 'hector ramirez', '1991-01-19', 'Varonil', '2431000005', 'hector.demo@ejemplo.test', 'Marta Ramírez', '2431000095'),
(6, 1, 'Cárlos Méndoza', 'carlos mendoza', '1994-05-14', 'Varonil', '2431000001', 'carlos.alt@ejemplo.test', 'Ana Mendoza', '2431000091'),
(7, NULL, 'Andrés Paredes', 'andres paredes', '1988-09-30', 'Varonil', '2431000007', 'andres.demo@ejemplo.test', 'Sofía Paredes', '2431000097');

INSERT INTO consentimientos (id_participante, id_evento, aviso_version, aceptado, evidencia) VALUES
(1, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo'),
(2, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo'),
(3, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo'),
(4, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo'),
(5, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo'),
(6, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo'),
(7, 1, 'v1.0-2026', 1, 'Aceptado en formulario web demo');

-- ----------------------------------------------------------------------------
-- 5. Inscripciones ficticias cubriendo todos los estados clave
-- ----------------------------------------------------------------------------
INSERT INTO inscripciones (
  id_inscripcion, id_evento, id_participante, id_categoria, folio, estado,
  posible_duplicado, motivo_estado
) VALUES
(1, 1, 1, 2, 'RBI26-0001', 'dorsal_asignado', 0, 'Inscripción ficticia de referencia (Carlos Mendoza B-024)'),
(2, 1, 2, 5, 'RBI26-0002', 'kit_entregado', 0, 'Kit y dorsal entregados en prueba'),
(3, 1, 3, 4, 'RBI26-0003', 'confirmada', 0, 'Pago validado y cupo confirmado, pendiente de dorsal'),
(4, 1, 4, 6, 'RBI26-0004', 'pendiente_de_pago', 0, 'Elegibilidad aprobada, esperando validación de pago'),
(5, 1, 5, 1, 'RBI26-0005', 'solicitud_recibida', 0, 'Recién enviada desde portal'),
(6, 1, 6, 2, 'RBI26-0006', 'en_revision', 1, 'Alerta automática: posible duplicado con RBI26-0001'),
(7, 1, 7, 3, 'RBI26-0007', 'cancelada', 0, 'Cancelación de prueba');

-- Dorsales de demostración (incluyendo B-024 del ejemplo ilustrativo)
INSERT INTO dorsales (id_evento, id_inscripcion, prefijo, numero, codigo_dorsal, estado) VALUES
(1, 1, 'B', 24, 'B-024', 'asignado'),
(1, 2, 'E', 1, 'E-001', 'asignado');

-- Pagos de demostración
INSERT INTO pagos (id_inscripcion, importe, metodo, referencia, estado, validado_por, observaciones) VALUES
(1, 100.00, 'transferencia', 'REF-DEMO-1001', 'validado', 3, 'Pago validado en carga de pruebas'),
(2, 100.00, 'efectivo', 'REF-DEMO-1002', 'validado', 3, 'Pago validado en carga de pruebas'),
(3, 100.00, 'deposito', 'REF-DEMO-1003', 'validado', 3, 'Pago validado en carga de pruebas'),
(4, 100.00, 'transferencia', 'REF-DEMO-1004', 'pendiente', NULL, 'Comprobante por validar');

-- Entrega de demostración
INSERT INTO entregas (id_inscripcion, kit_entregado, dorsal_entregado, id_usuario, observaciones) VALUES
(2, 1, 1, 4, 'Entrega de prueba completa');

-- Registro inicial en bitácora de auditoría
INSERT INTO historial (id_usuario, actor_tipo, entidad, id_registro, accion, valores_antes, valores_despues) VALUES
(1, 'sistema', 'eventos', 1, 'SEED_INICIAL', NULL, '{"evento":"2.º Reto Bike Izúcar 2026","estado":"activo"}'),
(3, 'usuario', 'pagos', 1, 'VALIDAR_PAGO', '{"estado":"pendiente"}', '{"estado":"validado","referencia":"REF-DEMO-1001"}'),
(2, 'usuario', 'dorsales', 1, 'ASIGNAR_DORSAL', NULL, '{"codigo_dorsal":"B-024","id_inscripcion":1}'),
(4, 'usuario', 'entregas', 1, 'REGISTRAR_ENTREGA', NULL, '{"id_inscripcion":2,"kit":true,"dorsal":true}');
