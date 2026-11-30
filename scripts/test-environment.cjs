const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { once } = require('node:events');

function testEnvironment() {
  const database = 'inventario_test_' + randomUUID().replaceAll('-', '');
  const uri = 'mongodb://127.0.0.1:27017/' + database;
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inventario-test-'));
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: uri,
    UPLOAD_DIR: uploadDir,
    JWT_SECRET: randomUUID() + randomUUID(),
    SESSION_SECRET: randomUUID() + randomUUID(),
    PUBLIC_REGISTRATION: 'true',
    CORS_ORIGINS: ''
  });
  return { uri, uploadDir, cleanUploads: () => fs.rmSync(uploadDir, { recursive: true, force: true }) };
}

async function availablePort() {
  const listener = net.createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}

module.exports = { testEnvironment, availablePort };
