const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { chromium } = require('playwright');
const { io } = require('socket.io-client');
const { availablePort } = require('./test-environment.cjs');

const email = 'demo.inventario.u4@example.test';
const password = process.env.DEMO_PASSWORD;
delete process.env.DEMO_PASSWORD;
const env = { ...process.env, NODE_ENV: 'development', PUBLIC_REGISTRATION: 'false',
  JWT_SECRET: randomUUID() + randomUUID(), SESSION_SECRET: randomUUID() + randomUUID() };
const root = path.join(__dirname, '..');
let child, browser, socket, connection, tempUpload, token, productId, savedName, base;
let output = '';
const passed = [];
let step = 'configuración';
const pass = message => { passed.push(message); console.log('PASS ' + message); };
const hash = data => createHash('sha256').update(data).digest('hex');

async function request(route, options = {}) {
  return fetch(base + route, { ...options, signal: AbortSignal.timeout(10000) });
}

async function start() {
  child = spawn(process.execPath, ['backend/app.js'], { cwd: root, env, windowsHide: true });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output += chunk; });
  for (let attempt = 0; attempt < 60 && child.exitCode === null; attempt++) {
    try { if ((await request('/api/health')).status === 200) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('Health check no disponible.');
}

async function stop() {
  if (!child || child.exitCode !== null || child.signalCode) return;
  const exit = once(child, 'exit');
  child.kill();
  await exit;
}

async function run() {
  assert.ok(typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72);
  const uri = new URL(env.MONGODB_URI);
  assert.equal(uri.protocol, 'mongodb+srv:');
  assert.equal(uri.username, 'inventario_app');
  assert.equal(uri.hostname, env.ATLAS_EXPECTED_HOST);
  assert.equal(uri.pathname, '/inventario');
  assert.equal(uri.searchParams.get('tls'), 'true');
  assert.ok(!['tlsInsecure', 'tlsAllowInvalidCertificates', 'tlsAllowInvalidHostnames', 'ssl', 'directConnection'].some(key => uri.searchParams.has(key)));
  const productsBackup = JSON.parse(fs.readFileSync(path.join(env.LOCAL_BACKUP_DIR, 'manifest.json'), 'utf8'));
  const evidence = path.join(env.LOCALAPPDATA, 'InventarioU4', 'evidencias');
  fs.mkdirSync(evidence, { recursive: true });
  tempUpload = fs.mkdtempSync(path.join(evidence, 'uploads-prueba-'));
  for (const { name, sha256 } of productsBackup.files) {
    assert.equal(path.basename(name), name);
    const copied = path.join(tempUpload, name);
    fs.copyFileSync(path.join(env.LOCAL_BACKUP_DIR, 'imagenes', name), copied, fs.constants.COPYFILE_EXCL);
    assert.equal(hash(fs.readFileSync(copied)), sha256);
  }
  env.UPLOAD_DIR = tempUpload;
  env.PORT = String(await availablePort());
  base = 'http://127.0.0.1:' + env.PORT;
  step = 'inicio y cuenta independiente';
  connection = await mongoose.createConnection(env.MONGODB_URI, { serverSelectionTimeoutMS: 7000 }).asPromise();
  const products = connection.collection('productos');
  assert.equal(await products.countDocuments(), productsBackup.products);
  const users = connection.collection('users');
  await users.createIndex({ email: 1 }, { unique: true });
  const demo = await users.findOne({ email });
  if (demo) assert.ok(await bcrypt.compare(password, demo.password));
  else {
    const now = new Date();
    await users.insertOne({ email, password: await bcrypt.hash(password, 12), createdAt: now, updatedAt: now, __v: 0 });
  }
  await start();
  assert.equal((await request('/api/products')).status, 401);
  pass('Health check 200 y rutas privadas protegidas');
  const login = await request('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
  });
  assert.equal(login.status, 200);
  token = (await login.json()).data.token;
  const headers = { Authorization: 'Bearer ' + token };
  pass('Cuenta de demostración autentica con bcrypt');
  step = 'interfaz y catálogo';
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(10000);
  step = 'navegación a la pantalla de acceso';
  assert.equal((await page.goto(base + '/acceso')).status(), 200);
  await page.getByRole('heading', { name: 'Bienvenido de nuevo' }).waitFor();
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  step = 'envío del formulario de acceso';
  const uiLogin = page.waitForResponse(response => response.url().endsWith('/api/auth/login') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  const uiLoginResponse = await uiLogin;
  assert.equal(uiLoginResponse.status(), 200);
  step = 'carga y captura del dashboard';
  await page.waitForURL('**/dashboard');
  await page.getByText('Precio promedio', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(evidence, 'atlas-dashboard.png') });
  step = 'carga del catálogo y las imágenes';
  await page.getByRole('link', { name: 'Productos', exact: true }).click();
  await page.waitForFunction(count => document.querySelectorAll('.product-card').length === count, productsBackup.products);
  for (const { name, sha256 } of productsBackup.files) {
    const image = await request('/uploads/' + encodeURIComponent(name));
    assert.equal(image.status, 200);
    assert.equal(hash(Buffer.from(await image.arrayBuffer())), sha256);
  }
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('.product-card img')];
    return images.length > 0 && images.every(image => image.complete && image.naturalWidth > 0);
  });
  await page.screenshot({ path: path.join(evidence, 'atlas-productos.png') });
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page.waitForURL('**/acceso');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('token')), null);
  pass('Dashboard, catálogo, imágenes y cierre de sesión verificados en Edge');

  step = 'CRUD y reconexión';
  socket = io(base, { auth: { token }, transports: ['websocket'], reconnectionDelay: 250 });
  await once(socket, 'connect', { signal: AbortSignal.timeout(10000) });
  const post = (body) => request('/api/products', { method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await post({ nombre: '', precio: -1 })).status, 400);
  savedName = 'Prueba Atlas ' + randomUUID();
  const event = once(socket, 'product:created', { signal: AbortSignal.timeout(10000) });
  const created = await post({ nombre: savedName, descripcion: 'Registro temporal de verificación', precio: 5 });
  assert.equal(created.status, 201);
  productId = (await created.json()).data._id;
  assert.equal((await event)[0].id, productId);
  const route = '/api/products/' + productId;
  const edited = await request(route, { method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ precio: 9 }) });
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).data.precio, 9);
  const disconnected = once(socket, 'disconnect', { signal: AbortSignal.timeout(10000) });
  await stop();
  await disconnected;
  const reconnected = once(socket, 'connect', { signal: AbortSignal.timeout(15000) });
  await start();
  await reconnected;
  const persisted = await request(route, { headers });
  assert.equal(persisted.status, 200);
  assert.equal((await persisted.json()).data.precio, 9);
  assert.equal((await request(route, { method: 'DELETE', headers })).status, 204);
  assert.equal((await request(route, { headers })).status, 404);
  assert.equal(await products.countDocuments(), productsBackup.products);
  pass('CRUD temporal, validación, eventos y persistencia tras reiniciar');
  for (const secret of [env.MONGODB_URI, password, token, env.JWT_SECRET, env.SESSION_SECRET]) {
    assert.ok(!output.includes(secret));
  }
  pass('Logs saneados');
  fs.writeFileSync(path.join(evidence, 'atlas-pruebas.json'), JSON.stringify({ checkedAt: new Date().toISOString(), passed }, null, 2));
}

run().catch(error => {
  console.error('Verificación detenida:', step, error.code || error.name);
  process.exitCode = 1;
}).finally(async () => {
  socket?.disconnect();
  await browser?.close();
  await stop();
  if (connection && savedName) {
    await connection.collection('productos').deleteOne(productId
      ? { _id: new mongoose.Types.ObjectId(productId), nombre: savedName }
      : { nombre: savedName });
  }
  await connection?.close();
  if (tempUpload) fs.rmSync(tempUpload, { recursive: true, force: true });
});
