const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { createHmac } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');
const { io: connectSocket } = require('socket.io-client');
const { testEnvironment, availablePort } = require('./test-environment.cjs');
const { uri, uploadDir, cleanUploads } = testEnvironment();

const origin = 'https://frontend.example.test';
const denied = 'https://otro.example.test';
const env = { ...process.env, NODE_ENV: 'production', CORS_ORIGINS: origin };
const credentials = { email: 'produccion@example.test', password: 'Solo-prueba-controlada-24' };
let child, socket;

function pass(message) { console.log('PASS ' + message); }

async function startServer(base, registration) {
  let output = '';
  child = spawn(process.execPath, ['backend/app.js'], {
    env: { ...env, PUBLIC_REGISTRATION: registration }, windowsHide: true
  });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output += chunk; });
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null) throw new Error('El servidor de prueba cerró durante el arranque.');
    if (output.includes(`Servidor activo en 0.0.0.0:${env.PORT}`)) {
      const response = await fetch(base + '/api/health');
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { data: { database: 'connected' } });
      return () => output;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('El servidor de prueba no inició a tiempo.');
}

async function stopServer() {
  if (!child || child.exitCode !== null || child.signalCode) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

function signFixture(payload) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const data = encode({ alg: 'HS256' }) + '.' + encode(payload);
  return data + '.' + createHmac('sha256', env.JWT_SECRET).update(data).digest('base64url');
}

async function run() {
  env.PORT = String(await availablePort());
  const base = 'http://127.0.0.1:' + env.PORT;
  for (const name of ['PORT', 'MONGODB_URI', 'JWT_SECRET', 'SESSION_SECRET', 'UPLOAD_DIR']) {
    const incomplete = { ...env };
    delete incomplete[name];
    const result = spawnSync(process.execPath, ['backend/app.js'], { env: incomplete, encoding: 'utf8', timeout: 8000 });
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(name));
  }
  pass('Producción exige puerto, URI, secretos y directorio de imágenes');

  const disconnected = spawnSync(process.execPath, ['-e', `
    const {server,io}=require('./backend/app');
    server.listen(0,'127.0.0.1',async()=>{
      try {
        const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/health');
        require('node:assert/strict').equal(res.status,503);
        require('node:assert/strict').deepEqual(await res.json(),{data:{database:'disconnected'}});
      } catch {process.exitCode=1} finally {await io.close()}
    });
  `], { env, timeout: 8000 });
  assert.equal(disconnected.status, 0);
  pass('Health check sin MongoDB devuelve 503 sin información de conexión');

  const logs = await startServer(base, 'true');
  pass('Escucha externa, puerto inyectado y health check 200');

  const call = (route, options) => fetch(base + route, options);
  const json = { Origin: origin, 'Content-Type': 'application/json' };
  let res = await call('/api/products', {
    method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'PATCH',
      'Access-Control-Request-Headers': 'Authorization, Content-Type' }
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
  assert.match(res.headers.get('access-control-allow-methods'), /PATCH/);
  assert.match(res.headers.get('access-control-allow-headers'), /Authorization/);
  assert.equal(res.headers.get('access-control-allow-credentials'), null);
  res = await call('/api/health', { headers: { Origin: denied } });
  assert.equal(res.status, 403);
  assert.equal(res.headers.get('access-control-allow-origin'), null);
  pass('Preflight CORS sin credenciales y rechazo de origen no autorizado');

  const post = (route, body) => call(route, { method: 'POST', headers: json, body: JSON.stringify(body) });
  assert.equal((await post('/api/auth/register', credentials)).status, 201);
  for (let i = 0; i < 7; i++) assert.equal((await post('/api/auth/register', {})).status, 400);
  assert.equal((await post('/api/auth/register', {})).status, 429);
  pass('Limitación de intentos de registro');
  res = await post('/api/auth/login', credentials);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
  const { data: { token } } = await res.json();
  const headers = { Origin: origin, Authorization: 'Bearer ' + token };
  for (const invalid of [token + 'x', signFixture({ sub: 'x' }), signFixture({ sub: 'x', exp: '9999999999' }), signFixture({ sub: 'x', exp: 1 })]) {
    assert.equal((await call('/api/products', { headers: { ...headers, Authorization: 'Bearer ' + invalid } })).status, 401);
  }
  pass('JWT entre orígenes y rechazo de firma o expiración inválida');

  res = await call('/login', { method: 'POST', redirect: 'manual', headers: { 'X-Forwarded-Proto': 'https' },
    body: new URLSearchParams(credentials) });
  assert.equal(res.status, 302);
  assert.match(res.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  pass('Sesión anterior emite cookie segura detrás del proxy');

  res = await call('/socket.io/?EIO=4&transport=polling', { headers: { Origin: denied } });
  assert.equal(res.status, 403);
  res = await call('/socket.io/?EIO=4&transport=polling', { headers: { Origin: origin } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
  socket = connectSocket(base, { auth: { token }, transports: ['websocket'],
    extraHeaders: { Origin: origin }, reconnectionDelay: 200 });
  await once(socket, 'connect');
  pass('Socket.IO permite el origen configurado y bloquea el ajeno');

  const form = new FormData();
  form.set('nombre', 'Producto de persistencia');
  form.set('descripcion', 'Verificación aislada');
  form.set('precio', '4');
  form.set('imagen', new Blob([fs.readFileSync('frontend/public/icon-192.png')], { type: 'image/png' }), 'icon.png');
  const event = once(socket, 'product:created');
  res = await call('/api/products', { method: 'POST', headers, body: form });
  assert.equal(res.status, 201);
  const { data: product } = await res.json();
  assert.equal((await event)[0].id, product._id);
  assert.ok(fs.existsSync(path.join(uploadDir, product.imagen)));
  pass('CRUD y evento WebSocket entre orígenes');

  const disconnectedSocket = once(socket, 'disconnect');
  await stopServer();
  await disconnectedSocket;
  const reconnected = once(socket, 'connect');
  const restartedLogs = await startServer(base, 'false');
  await reconnected;
  assert.equal((await call('/api/products/' + product._id, { headers })).status, 200);
  res = await call('/uploads/' + product.imagen, { headers: { Origin: origin } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), fs.readFileSync('frontend/public/icon-192.png'));
  assert.equal((await call('/api/products/' + product._id, { method: 'DELETE', headers })).status, 204);
  assert.equal((await call('/uploads/' + product.imagen)).status, 404);
  pass('Reconexión y persistencia de imagen tras reiniciar, con eliminación verificada');

  assert.equal((await post('/api/auth/register', credentials)).status, 403);
  assert.equal((await call('/register')).status, 403);
  pass('Registro público deshabilitable en la SPA y en las vistas anteriores');

  for (let i = 0; i < 15; i++) assert.equal((await post('/api/auth/login', {})).status, 401);
  res = await post('/api/auth/login', {});
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get('retry-after')) > 0);
  pass('Limitación de intentos con Retry-After');

  res = await call('/productos-spa/' + product._id + '/editar');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Panel de gestión/);
  const combined = logs() + restartedLogs();
  assert.match(combined, /"durationMs":\d+/);
  for (const secret of [env.JWT_SECRET, env.SESSION_SECRET, uri, credentials.password, token]) {
    assert.ok(!combined.includes(secret));
  }
  pass('Ruta directa SPA y logs HTTP sin secretos');
}

const deadline = setTimeout(() => {
  child?.kill();
  console.error('La comprobación de producción superó el tiempo disponible.');
  process.exit(1);
}, 45000);
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  socket?.disconnect();
  await stopServer();
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
    cleanUploads();
    clearTimeout(deadline);
  }
});
