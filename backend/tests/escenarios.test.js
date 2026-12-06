/**
 * Archivo: backend/tests/escenarios.test.js
 * Qué es: Pruebas completas del sistema
 * Para qué sirve: Pruebas automáticas que simulan casos reales (repetidos, cupo lleno, dos operadores pidiendo el último dorsal, permisos y descargas) para revisar que todo funcione bien.
 */

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../src/app');
const { pool } = require('../src/config/db');

let server;
let baseUrl;
let adminToken;
let operadorToken;
let pagosToken;
let kitsToken;
let comiteToken;

let testEventId;
let catAId; // Varonil 18-45, cupo 5, rango T-001..T-001 (para CP-09 concurrencia)
let catBId; // Varonil 18-59, cupo 1, rango U-001..U-010 (para CP-05 cupo y CP-10 cambio categoría)
let catVetId; // Varonil 60-99, cupo 5 (para CP-04 edad incompatible)

let folioCP01;
let inscCP01Id;
let inscConc1Id;
let inscConc2Id;

async function api(route, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

async function loginAs(correo, password) {
  const r = await api('/api/auth/login', { method: 'POST', body: { correo, password } });
  assert.equal(r.status, 200, `Login falló para ${correo}`);
  return r.data.token;
}

describe('CICLOREGISTRO PWA - Suite Integral CP-01 a CP-18', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    adminToken = await loginAs('admin@cicloregistro.local', 'Admin2026!');
    operadorToken = await loginAs('operador@cicloregistro.local', 'Operador2026!');
    pagosToken = await loginAs('pagos@cicloregistro.local', 'Pagos2026!');
    kitsToken = await loginAs('kits@cicloregistro.local', 'Kits2026!');
    comiteToken = await loginAs('comite@cicloregistro.local', 'Comite2026!');

    // Crear evento aislado para no alterar datos de demostración del evento 1
    const [evRes] = await pool.query(
      `INSERT INTO eventos (
        nombre, fecha, distancia_km, sede, hora_entrega_kits, hora_salida,
        cuota, bolsa_premios, beneficios, fecha_referencia_edad,
        politica_duplicados, politica_cupo_agotado, admite_menores,
        requiere_correo_obligatorio, requiere_pago_dorsal, reutilizar_dorsal_cancelado,
        aviso_version_actual, aviso_privacidad_texto, estado
      ) VALUES (
        'Evento Pruebas Automatizadas', '2026-11-29', 40.00, 'Zócalo Test', '07:00', '08:00',
        100.00, 1000.00, 'Prueba', '2026-11-29',
        'alertar_y_revisar', 'bloquear', 0, 1, 1, 0, 'v-test', 'Aviso test', 'activo'
      )`
    );
    testEventId = evRes.insertId;

    const c1 = await api('/api/categorias', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, nombre: 'Cat Test A', modalidad: 'Varonil', cupo_maximo: 5, edad_min: 18, edad_max: 45 },
    });
    assert.equal(c1.status, 201);
    catAId = c1.data.id_categoria;

    const c2 = await api('/api/categorias', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, nombre: 'Cat Test B Cupo1', modalidad: 'Varonil', cupo_maximo: 1, edad_min: 18, edad_max: 59 },
    });
    assert.equal(c2.status, 201);
    catBId = c2.data.id_categoria;

    const c3 = await api('/api/categorias', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, nombre: 'Cat Test Veteranos', modalidad: 'Varonil', cupo_maximo: 5, edad_min: 60, edad_max: 99 },
    });
    assert.equal(c3.status, 201);
    catVetId = c3.data.id_categoria;

    // Rango de 1 solo dorsal para probar concurrencia CP-09
    const rA = await api('/api/dorsales/config', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, id_categoria: catAId, prefijo: 'T', numero_inicial: 1, numero_final: 1 },
    });
    assert.equal(rA.status, 201);

    const rB = await api('/api/dorsales/config', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, id_categoria: catBId, prefijo: 'U', numero_inicial: 1, numero_final: 10 },
    });
    assert.equal(rB.status, 201);
  });

  after(async () => {
    if (testEventId) {
      await pool.query('DELETE FROM historial WHERE entidad = "inscripciones" AND id_registro IN (SELECT id_inscripcion FROM inscripciones WHERE id_evento = ?)', [testEventId]);
      await pool.query('DELETE FROM entregas WHERE id_inscripcion IN (SELECT id_inscripcion FROM inscripciones WHERE id_evento = ?)', [testEventId]);
      await pool.query('DELETE FROM comprobantes WHERE id_inscripcion IN (SELECT id_inscripcion FROM inscripciones WHERE id_evento = ?)', [testEventId]);
      await pool.query('DELETE FROM pagos WHERE id_inscripcion IN (SELECT id_inscripcion FROM inscripciones WHERE id_evento = ?)', [testEventId]);
      await pool.query('DELETE FROM dorsales WHERE id_evento = ?', [testEventId]);
      await pool.query('DELETE FROM consentimientos WHERE id_evento = ?', [testEventId]);
      await pool.query('DELETE FROM inscripciones WHERE id_evento = ?', [testEventId]);
      await pool.query('DELETE FROM configuracion_dorsales WHERE id_evento = ?', [testEventId]);
      await pool.query('DELETE FROM categorias WHERE id_evento = ?', [testEventId]);
      await pool.query('DELETE FROM eventos WHERE id_evento = ?', [testEventId]);
    }
    await pool.end();
    if (server) server.close();
  });

  it('CP-01: Registro correcto genera folio y estado solicitud_recibida', async () => {
    const res = await api('/api/public/inscripciones', {
      method: 'POST',
      body: {
        id_evento: testEventId,
        nombre: 'Luis Ángel Ortega',
        fecha_nacimiento: '1995-04-10',
        modalidad: 'Varonil',
        telefono: '2439990001',
        correo: 'luis.ortega@test.local',
        club: 'Club Test Izúcar',
        id_categoria: catAId,
        contacto_emergencia_nombre: 'María Ortega',
        contacto_emergencia_tel: '2439990099',
        acepta_aviso: true,
      },
    });
    assert.equal(res.status, 201);
    assert.match(res.data.folio, /^RBI26-\d{4,}$/);
    assert.equal(res.data.estado, 'solicitud_recibida');
    folioCP01 = res.data.folio;
    inscCP01Id = res.data.id_inscripcion;
  });

  it('CP-02: Campo obligatorio vacío impide envío', async () => {
    const res = await api('/api/public/inscripciones', {
      method: 'POST',
      body: {
        id_evento: testEventId,
        nombre: 'Sin Correo',
        fecha_nacimiento: '1995-04-10',
        modalidad: 'Varonil',
        telefono: '2439990002',
        correo: '',
        id_categoria: catAId,
        contacto_emergencia_nombre: 'Resp',
        contacto_emergencia_tel: '2439990088',
        acepta_aviso: true,
      },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.code, 'EMAIL_REQUIRED');
  });

  it('CP-03: Posible duplicado con variación de nombre alerta y marca en_revision', async () => {
    const res = await api('/api/public/inscripciones', {
      method: 'POST',
      body: {
        id_evento: testEventId,
        nombre: '  luis  angel   ortega ',
        fecha_nacimiento: '1995-04-10',
        modalidad: 'Varonil',
        telefono: '2439990001',
        correo: 'otro@test.local',
        id_categoria: catAId,
        contacto_emergencia_nombre: 'María Ortega',
        contacto_emergencia_tel: '2439990099',
        acepta_aviso: true,
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.posible_duplicado, true);
    assert.equal(res.data.estado, 'en_revision');
    assert.equal(res.data.duplicado_folio, folioCP01);
  });

  it('CP-04: Categoría incompatible por edad informa error y no registra', async () => {
    const res = await api('/api/public/inscripciones', {
      method: 'POST',
      body: {
        id_evento: testEventId,
        nombre: 'Joven en Veteranos',
        fecha_nacimiento: '2000-01-01',
        modalidad: 'Varonil',
        telefono: '2439990003',
        correo: 'joven@test.local',
        id_categoria: catVetId,
        contacto_emergencia_nombre: 'Tutor Test',
        contacto_emergencia_tel: '2439990077',
        acepta_aviso: true,
      },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.code, 'CATEGORY_INCOMPATIBLE');
  });

  it('CP-06: Rango inválido (inicio > final) es rechazado', async () => {
    const res = await api('/api/dorsales/config', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, id_categoria: catVetId, prefijo: 'V', numero_inicial: 50, numero_final: 10 },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.code, 'INVALID_RANGE');
  });

  it('CP-07: Rangos conflictivos (traslapados) detectados y bloqueados', async () => {
    const res = await api('/api/dorsales/config', {
      method: 'POST',
      token: adminToken,
      body: { id_evento: testEventId, id_categoria: catVetId, prefijo: 'U', numero_inicial: 5, numero_final: 20 },
    });
    assert.equal(res.status, 409);
    assert.equal(res.data.code, 'OVERLAPPING_BIB_RANGE');
  });

  it('CP-11 y CP-17: Comprobante sin pago muestra pendiente y promo sin dorsal se bloquea', async () => {
    const comp = await api('/api/public/comprobante', {
      method: 'POST',
      body: { folio: folioCP01, fecha_nacimiento: '1995-04-10' },
    });
    assert.equal(comp.status, 200);
    assert.equal(comp.data.estado_pago, 'pendiente');
    assert.equal(comp.data.dorsal_asignado_flag, false);

    const promo = await api('/api/public/promocional', {
      method: 'POST',
      body: { folio: folioCP01, fecha_nacimiento: '1995-04-10' },
    });
    assert.equal(promo.status, 409);
    assert.equal(promo.data.code, 'PROMO_NOT_READY');
  });

  it('CP-09 y CP-08: Asignación simultánea del último dorsal (solo 1 gana) + restricción UNIQUE BD', async () => {
    // Crear segundo candidato en catAId (solo existe T-001 disponible)
    const r2 = await api('/api/public/inscripciones', {
      method: 'POST',
      body: {
        id_evento: testEventId,
        nombre: 'Pedro Concurrente',
        fecha_nacimiento: '1993-06-15',
        modalidad: 'Varonil',
        telefono: '2439990004',
        correo: 'pedro.conc@test.local',
        id_categoria: catAId,
        contacto_emergencia_nombre: 'Ref Conc',
        contacto_emergencia_tel: '2439990066',
        acepta_aviso: true,
      },
    });
    assert.equal(r2.status, 201);
    inscConc1Id = inscCP01Id;
    inscConc2Id = r2.data.id_inscripcion;

    // Validar pago para ambos
    const p1 = await api('/api/pagos', {
      method: 'POST',
      token: pagosToken,
      body: { id_inscripcion: inscConc1Id, importe: 100, metodo: 'transferencia', referencia: 'TEST-C1', estado: 'validado' },
    });
    const p2 = await api('/api/pagos', {
      method: 'POST',
      token: pagosToken,
      body: { id_inscripcion: inscConc2Id, importe: 100, metodo: 'transferencia', referencia: 'TEST-C2', estado: 'validado' },
    });
    assert.equal(p1.status, 201);
    assert.equal(p2.status, 201);

    // Dos operadores solicitan simultáneamente el único dorsal T-001
    const [a1, a2] = await Promise.all([
      api('/api/dorsales/asignar', { method: 'POST', token: adminToken, body: { id_inscripcion: inscConc1Id } }),
      api('/api/dorsales/asignar', { method: 'POST', token: operadorToken, body: { id_inscripcion: inscConc2Id } }),
    ]);

    const statuses = [a1.status, a2.status].sort();
    assert.deepEqual(statuses, [200, 409]);
    const winner = a1.status === 200 ? a1 : a2;
    assert.equal(winner.data.codigo_dorsal, 'T-001');

    // CP-08: intentar insertar manualmente el mismo dorsal en MySQL falla por UNIQUE
    await assert.rejects(
      pool.query(
        `INSERT INTO dorsales (id_evento, id_inscripcion, prefijo, numero, codigo_dorsal, estado)
         VALUES (?, ?, 'T', 1, 'T-001', 'asignado')`,
        [testEventId, inscConc2Id]
      ),
      (err) => err.code === 'ER_DUP_ENTRY'
    );
  });

  it('CP-17 (habilitado): Imagen promocional permitida solo cuando tiene dorsal definitivo', async () => {
    const consulta = await api('/api/public/consulta', {
      method: 'POST',
      body: { folio: folioCP01, fecha_nacimiento: '1995-04-10' },
    });
    if (consulta.data.dorsal_asignado_flag) {
      const promo = await api('/api/public/promocional', {
        method: 'POST',
        body: { folio: folioCP01, fecha_nacimiento: '1995-04-10' },
      });
      assert.equal(promo.status, 200);
      assert.equal(promo.data.habilitada, true);
    }
  });

  it('CP-10, CP-05 y CP-18: Cambio de categoría revisa dorsal anterior, bloquea cupo agotado y deja auditoría', async () => {
    // Asegurar que inscConc1Id tenga T-001; si lo ganó inscConc2Id, usamos el ganador
    const [dRows] = await pool.query('SELECT id_inscripcion FROM dorsales WHERE id_evento = ? AND codigo_dorsal = "T-001"', [testEventId]);
    const ownerId = dRows[0].id_inscripcion;
    const otherId = ownerId === inscConc1Id ? inscConc2Id : inscConc1Id;

    // Mover el dueño de T-001 hacia catBId (cupo 1, rango U-001..U-010)
    const move = await api(`/api/inscripciones/${ownerId}`, {
      method: 'PATCH',
      token: operadorToken,
      body: { id_categoria: catBId, motivo_estado: 'Prueba cambio de categoría CP-10' },
    });
    assert.equal(move.status, 200);
    assert.equal(move.data.dorsal_retenido, 'T-001');
    assert.equal(move.data.estado, 'confirmada');

    // CP-05: intentar mover el segundo participante a catBId (cupo=1 ya lleno) -> 409 QUOTA_FULL
    const overflow = await api(`/api/inscripciones/${otherId}`, {
      method: 'PATCH',
      token: operadorToken,
      body: { id_categoria: catBId, motivo_estado: 'Intento superar cupo CP-05' },
    });
    assert.equal(overflow.status, 409);
    assert.equal(overflow.data.code, 'QUOTA_FULL');

    // Asignarle ahora nuevo dorsal compatible en catBId (U-001)
    const assignU = await api('/api/dorsales/asignar', {
      method: 'POST',
      token: operadorToken,
      body: { id_inscripcion: ownerId },
    });
    assert.equal(assignU.status, 200);
    assert.equal(assignU.data.codigo_dorsal, 'U-001');

    // CP-18: Verificar bitácora con usuario, fecha y valores antes/después
    const hist = await api('/api/historial', { token: adminToken });
    assert.equal(hist.status, 200);
    const cam = hist.data.find((h) => h.accion === 'CAMBIAR_CATEGORIA' && h.id_registro === ownerId);
    assert.ok(cam, 'Debe existir registro de CAMBIAR_CATEGORIA en historial');
    assert.ok(cam.valores_antes && cam.valores_despues);
  });

  it('CP-12: Entrega única de kit y bloqueo ante doble entrega', async () => {
    const [dRows] = await pool.query('SELECT id_inscripcion FROM dorsales WHERE id_evento = ? AND codigo_dorsal = "U-001"', [testEventId]);
    const idInsc = dRows[0].id_inscripcion;

    const ent1 = await api('/api/entregas', {
      method: 'POST',
      token: kitsToken,
      body: { id_inscripcion: idInsc, kit_entregado: true, dorsal_entregado: true },
    });
    assert.equal(ent1.status, 201);

    const ent2 = await api('/api/entregas', {
      method: 'POST',
      token: kitsToken,
      body: { id_inscripcion: idInsc, kit_entregado: true, dorsal_entregado: true },
    });
    assert.equal(ent2.status, 409);
    assert.equal(ent2.data.code, 'ALREADY_DELIVERED');
  });

  it('CP-13 y CP-14: Snapshot offline sanitizado, artefactos PWA y sincronización con conflictos', async () => {
    // Verificar archivos PWA requeridos
    const swPath = path.join(__dirname, '../../frontend/public/sw.js');
    const manPath = path.join(__dirname, '../../frontend/public/manifest.webmanifest');
    const offPath = path.join(__dirname, '../../frontend/public/offline.html');
    assert.ok(fs.existsSync(swPath) && fs.existsSync(manPath) && fs.existsSync(offPath));

    // Snapshot autorizado no debe incluir teléfonos ni contactos de emergencia
    const snap = await api(`/api/sync/snapshot?id_evento=${testEventId}`, { token: kitsToken });
    assert.equal(snap.status, 200);
    assert.ok(Array.isArray(snap.data.participantes_autorizados));
    const sample = snap.data.participantes_autorizados[0];
    assert.equal(sample.telefono, undefined);
    assert.equal(sample.contacto_emergencia_tel, undefined);

    // CP-14: Sincronizar lote con 1 válido y 1 inválido (categoría incompatible)
    const syncRes = await api('/api/sync/cola-publica', {
      method: 'POST',
      body: {
        operaciones: [
          {
            id_local: 'OFF-1',
            tipo: 'nueva_inscripcion',
            payload: {
              id_evento: testEventId,
              nombre: 'Ciclista Offline Valido',
              fecha_nacimiento: '1992-08-08',
              modalidad: 'Varonil',
              telefono: '2439990011',
              correo: 'off1@test.local',
              id_categoria: catAId,
              contacto_emergencia_nombre: 'Emergencia Off',
              contacto_emergencia_tel: '2439990022',
              acepta_aviso: true,
            },
          },
          {
            id_local: 'OFF-2',
            tipo: 'nueva_inscripcion',
            payload: {
              id_evento: testEventId,
              nombre: 'Ciclista Offline Conflicto',
              fecha_nacimiento: '2002-01-01',
              modalidad: 'Varonil',
              telefono: '2439990033',
              correo: 'off2@test.local',
              id_categoria: catVetId, // Edad 24 incompatible con 60+
              contacto_emergencia_nombre: 'Emergencia Off2',
              contacto_emergencia_tel: '2439990044',
              acepta_aviso: true,
            },
          },
        ],
      },
    });
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.data.sincronizadas, 1);
    assert.equal(syncRes.data.conflictos, 1);
  });

  it('CP-15: Control de acceso por rol (operador no puede modificar rangos ni evento)', async () => {
    const r1 = await api('/api/dorsales/config', {
      method: 'POST',
      token: operadorToken,
      body: { id_evento: testEventId, id_categoria: catVetId, prefijo: 'W', numero_inicial: 1, numero_final: 10 },
    });
    assert.equal(r1.status, 403);
    assert.equal(r1.data.code, 'FORBIDDEN');

    const r2 = await api(`/api/reportes/bitacora`, { token: kitsToken });
    assert.equal(r2.status, 403);
  });

  it('CP-16: Exportación de reportes en CSV, XLSX y PDF con filtros y metadatos', async () => {
    const csv = await api(`/api/reportes/lista_general/export?id_evento=${testEventId}&formato=csv`, { token: comiteToken });
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    assert.match(csv.data, /Generado:/);

    const xlsx = await fetch(`${baseUrl}/api/reportes/lista_general/export?id_evento=${testEventId}&formato=xlsx`, {
      headers: { Authorization: `Bearer ${comiteToken}` },
    });
    assert.equal(xlsx.status, 200);
    assert.match(xlsx.headers.get('content-type'), /spreadsheetml/);

    const pdf = await fetch(`${baseUrl}/api/reportes/lista_general/export?id_evento=${testEventId}&formato=pdf`, {
      headers: { Authorization: `Bearer ${comiteToken}` },
    });
    assert.equal(pdf.status, 200);
    assert.match(pdf.headers.get('content-type'), /application\/pdf/);
  });
});
