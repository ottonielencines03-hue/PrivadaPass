import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import app from '../src/index.js';
import db from '../src/config/db.js';

let server;
let baseUrl;

/**
 * Genera un JWT firmado con el mismo secreto configurado en la app.
 * @param {number} id
 * @param {'ADMIN' | 'RESIDENTE' | 'GUARDIA'} rol
 * @param {object} [options]
 * @returns {string}
 */
function signToken(id, rol, options = { expiresIn: '1h' }) {
  const secret = process.env.JWT_SECRET || 'secret';
  return jwt.sign({ id, rol }, secret, options);
}

/**
 * Cliente HTTP ligero sobre fetch nativo para probar la API levantada en puerto efímero.
 */
async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
  await db.pool.end();
});

describe('1. Health check y rutas inexistentes', () => {
  it('GET /api/health debe responder 200 con status ok y timestamp ISO', async () => {
    const { status, data } = await request('/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
    assert.equal(data.message, 'PrivadaPass API is running');
    assert.ok(!Number.isNaN(Date.parse(data.timestamp)));
  });

  it('GET /api/ruta-inexistente debe responder 404', async () => {
    const { status, data } = await request('/api/ruta-inexistente');
    assert.equal(status, 404);
    assert.equal(data.error, 'Ruta no encontrada');
  });
});

describe('2. Autenticación — Rechazo sin token o con token inválido (401)', () => {
  const rutasProtegidas = [
    ['GET', '/api/auth/me'],
    ['POST', '/api/auth/register'],
    ['GET', '/api/usuarios'],
    ['PATCH', '/api/usuarios/1/activo'],
    ['GET', '/api/viviendas'],
    ['POST', '/api/viviendas'],
    ['GET', '/api/visitantes'],
    ['PATCH', '/api/visitantes/1/veto'],
    ['GET', '/api/pases/mis-pases'],
    ['GET', '/api/pases'],
    ['POST', '/api/pases'],
    ['PATCH', '/api/pases/1/cancelar'],
    ['POST', '/api/accesos/escanear'],
    ['GET', '/api/accesos/presencia'],
    ['GET', '/api/accesos/bitacora'],
    ['GET', '/api/alertas'],
    ['GET', '/api/analitica/resumen'],
    ['GET', '/api/analitica/exportar-pdf'],
  ];

  for (const [method, path] of rutasProtegidas) {
    it(`${method} ${path} sin header Authorization responde 401`, async () => {
      const { status, data } = await request(path, { method });
      assert.equal(status, 401);
      assert.match(data.error, /Token no proporcionado/i);
    });
  }

  it('rechaza con 401 si el header no usa esquema Bearer', async () => {
    const token = signToken(1, 'ADMIN');
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Basic ${token}` },
    });
    assert.equal(res.status, 401);
  });

  it('rechaza con 401 cuando el JWT tiene firma inválida', async () => {
    const fakeToken = jwt.sign({ id: 1, rol: 'ADMIN' }, 'clave-incorrecta', { expiresIn: '1h' });
    const { status, data } = await request('/api/auth/me', { token: fakeToken });
    assert.equal(status, 401);
    assert.equal(data.error, 'Token inválido');
  });

  it('rechaza con 401 cuando el JWT está expirado', async () => {
    const expiredToken = signToken(1, 'ADMIN', { expiresIn: -10 });
    const { status, data } = await request('/api/auth/me', { token: expiredToken });
    assert.equal(status, 401);
    assert.equal(data.error, 'Token expirado');
  });
});

describe('3. Control de acceso basado en roles — RBAC (403)', () => {
  const tokenResidente = signToken(10, 'RESIDENTE');
  const tokenGuardia = signToken(20, 'GUARDIA');
  const tokenAdmin = signToken(1, 'ADMIN');

  const casosProhibidos = [
    // RESIDENTE no puede acceder a endpoints de ADMIN ni de GUARDIA
    ['RESIDENTE', tokenResidente, 'POST', '/api/auth/register'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/usuarios'],
    ['RESIDENTE', tokenResidente, 'PATCH', '/api/usuarios/2/activo'],
    ['RESIDENTE', tokenResidente, 'POST', '/api/viviendas'],
    ['RESIDENTE', tokenResidente, 'PUT', '/api/viviendas/1'],
    ['RESIDENTE', tokenResidente, 'PATCH', '/api/viviendas/1/estatus'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/visitantes'],
    ['RESIDENTE', tokenResidente, 'PATCH', '/api/visitantes/1/veto'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/pases'],
    ['RESIDENTE', tokenResidente, 'POST', '/api/accesos/escanear'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/accesos/presencia'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/accesos/bitacora'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/alertas'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/analitica/resumen'],
    ['RESIDENTE', tokenResidente, 'GET', '/api/analitica/exportar-pdf'],

    // GUARDIA no puede administrar cuentas/viviendas/vetos, crear pases ni ver bitácora/analítica
    ['GUARDIA', tokenGuardia, 'POST', '/api/auth/register'],
    ['GUARDIA', tokenGuardia, 'GET', '/api/usuarios'],
    ['GUARDIA', tokenGuardia, 'POST', '/api/viviendas'],
    ['GUARDIA', tokenGuardia, 'PATCH', '/api/visitantes/1/veto'],
    ['GUARDIA', tokenGuardia, 'POST', '/api/pases'],
    ['GUARDIA', tokenGuardia, 'GET', '/api/pases/mis-pases'],
    ['GUARDIA', tokenGuardia, 'PATCH', '/api/pases/1/cancelar'],
    ['GUARDIA', tokenGuardia, 'GET', '/api/accesos/bitacora'],
    ['GUARDIA', tokenGuardia, 'GET', '/api/analitica/resumen'],

    // ADMIN no puede generar pases como residente ni escanear QR como guardia
    ['ADMIN', tokenAdmin, 'POST', '/api/pases'],
    ['ADMIN', tokenAdmin, 'GET', '/api/pases/mis-pases'],
    ['ADMIN', tokenAdmin, 'POST', '/api/accesos/escanear'],
  ];

  for (const [rol, token, method, path] of casosProhibidos) {
    it(`${rol} recibe 403 en ${method} ${path}`, async () => {
      const { status, data } = await request(path, {
        method,
        token,
        body: method === 'GET' ? undefined : {},
      });
      assert.equal(status, 403);
      assert.match(data.error, /Acceso denegado/i);
    });
  }
});

describe('4. Validaciones de entrada en controladores (400)', () => {
  const tokenAdmin = signToken(1, 'ADMIN');
  const tokenResidente = signToken(10, 'RESIDENTE');
  const tokenGuardia = signToken(20, 'GUARDIA');

  it('POST /api/auth/login rechaza 400 si falta correo o password', async () => {
    const res1 = await request('/api/auth/login', {
      method: 'POST',
      body: { correo: 'admin@privadapass.com' },
    });
    assert.equal(res1.status, 400);
    assert.equal(res1.data.error, 'Correo y contraseña requeridos');

    const res2 = await request('/api/auth/login', {
      method: 'POST',
      body: { password: 'Admin123!' },
    });
    assert.equal(res2.status, 400);
  });

  it('POST /api/auth/register rechaza 400 con campos faltantes o rol inválido', async () => {
    const resFaltante = await request('/api/auth/register', {
      method: 'POST',
      token: tokenAdmin,
      body: { nombre_completo: 'Test', correo: 'test@privadapass.com' },
    });
    assert.equal(resFaltante.status, 400);

    const resRolInvalido = await request('/api/auth/register', {
      method: 'POST',
      token: tokenAdmin,
      body: {
        nombre_completo: 'Test User',
        correo: 'test@privadapass.com',
        password: 'Password123!',
        rol: 'SUPERADMIN',
      },
    });
    assert.equal(resRolInvalido.status, 400);
    assert.match(resRolInvalido.data.error, /Rol inválido/i);
  });

  it('PATCH /api/usuarios/:id/activo rechaza 400 si activo no es booleano o si el admin se auto-desactiva', async () => {
    const resNoBool = await request('/api/usuarios/2/activo', {
      method: 'PATCH',
      token: tokenAdmin,
      body: { activo: 'false' },
    });
    assert.equal(resNoBool.status, 400);

    const resAutoDesactivar = await request('/api/usuarios/1/activo', {
      method: 'PATCH',
      token: tokenAdmin,
      body: { activo: false },
    });
    assert.equal(resAutoDesactivar.status, 400);
    assert.match(resAutoDesactivar.data.error, /propia cuenta/i);
  });

  it('POST /api/viviendas y PATCH /api/viviendas/:id/estatus validan campos y catálogo de estatus', async () => {
    const resCrear = await request('/api/viviendas', {
      method: 'POST',
      token: tokenAdmin,
      body: { calle: 'Av. Los Pinos' },
    });
    assert.equal(resCrear.status, 400);

    const resSinEstatus = await request('/api/viviendas/1/estatus', {
      method: 'PATCH',
      token: tokenAdmin,
      body: {},
    });
    assert.equal(resSinEstatus.status, 400);

    const resEstatusInvalido = await request('/api/viviendas/1/estatus', {
      method: 'PATCH',
      token: tokenAdmin,
      body: { estatus: 'CLAUSURADO' },
    });
    assert.equal(resEstatusInvalido.status, 400);
    assert.match(resEstatusInvalido.data.error, /Estatus inválido/i);
  });

  it('PATCH /api/visitantes/:id/veto rechaza 400 si estatus_veto no es booleano', async () => {
    const { status, data } = await request('/api/visitantes/1/veto', {
      method: 'PATCH',
      token: tokenAdmin,
      body: { estatus_veto: 1 },
    });
    assert.equal(status, 400);
    assert.match(data.error, /booleano/i);
  });

  it('POST /api/pases valida campos obligatorios, catálogos y coherencia de fechas', async () => {
    const resFaltante = await request('/api/pases', {
      method: 'POST',
      token: tokenResidente,
      body: { id_vivienda: 1 },
    });
    assert.equal(resFaltante.status, 400);

    const basePayload = {
      id_vivienda: 1,
      tipo_pase: 'UNICO',
      fecha_inicio_valida: '2026-12-10T10:00:00.000Z',
      fecha_expiracion: '2026-12-10T14:00:00.000Z',
      visitante: {
        nombre_completo: 'Visitante Prueba',
        tipo_visitante: 'INVITADO',
      },
    };

    const resTipoPase = await request('/api/pases', {
      method: 'POST',
      token: tokenResidente,
      body: { ...basePayload, tipo_pase: 'PERMANENTE' },
    });
    assert.equal(resTipoPase.status, 400);
    assert.match(resTipoPase.data.error, /tipo_pase inválido/i);

    const resTipoVisitante = await request('/api/pases', {
      method: 'POST',
      token: tokenResidente,
      body: {
        ...basePayload,
        visitante: { nombre_completo: 'Visitante Prueba', tipo_visitante: 'OTRO' },
      },
    });
    assert.equal(resTipoVisitante.status, 400);
    assert.match(resTipoVisitante.data.error, /tipo_visitante inválido/i);

    const resFechaInvalida = await request('/api/pases', {
      method: 'POST',
      token: tokenResidente,
      body: { ...basePayload, fecha_inicio_valida: 'no-es-fecha' },
    });
    assert.equal(resFechaInvalida.status, 400);
    assert.equal(resFechaInvalida.data.error, 'Formato de fecha inválido');

    const resRangoInverso = await request('/api/pases', {
      method: 'POST',
      token: tokenResidente,
      body: {
        ...basePayload,
        fecha_inicio_valida: '2026-12-10T14:00:00.000Z',
        fecha_expiracion: '2026-12-10T14:00:00.000Z',
      },
    });
    assert.equal(resRangoInverso.status, 400);
    assert.match(resRangoInverso.data.error, /estrictamente posterior/i);
  });

  it('POST /api/accesos/escanear rechaza 400 cuando codigo_token está vacío o son espacios', async () => {
    const resVacio = await request('/api/accesos/escanear', {
      method: 'POST',
      token: tokenGuardia,
      body: { codigo_token: '   ' },
    });
    assert.equal(resVacio.status, 400);
    assert.equal(resVacio.data.error, 'El campo codigo_token es obligatorio');
  });
});
