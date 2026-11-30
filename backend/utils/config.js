require('./env');
const path = require('node:path');

const production = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT ?? (production ? '' : 3000));
const mongoUri = process.env.MONGODB_URI || (production ? '' : 'mongodb://127.0.0.1:27017/inventario');
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '../uploads');

if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto válido.');
for (const name of ['JWT_SECRET', 'SESSION_SECRET']) {
  const secret = process.env[name]?.trim() || '';
  if (secret.length < 32 || (production && secret.startsWith('reemplaza_'))) {
    throw new Error(name + ' requiere un secreto de al menos 32 caracteres.');
  }
}
if (production && process.env.JWT_SECRET === process.env.SESSION_SECRET) {
  throw new Error('JWT_SECRET y SESSION_SECRET deben ser diferentes.');
}
if (!/^mongodb(?:\+srv)?:\/\/[^/\s]+(?:\/[^\s]*)?$/.test(mongoUri)) {
  throw new Error('MONGODB_URI requiere una cadena de conexión válida.');
}
if (production && (!process.env.UPLOAD_DIR || !path.isAbsolute(uploadDir))) {
  throw new Error('UPLOAD_DIR requiere una ruta absoluta en producción.');
}
const origins = new Set();
for (const value of (process.env.CORS_ORIGINS || '').split(',').map(item => item.trim()).filter(Boolean)) {
  let url;
  try { url = new URL(value); } catch {}
  if (!url || !['http:', 'https:'].includes(url.protocol) ||
      (production && url.protocol !== 'https:') || value.replace(/\/$/, '') !== url.origin) {
    throw new Error('CORS_ORIGINS requiere orígenes HTTP válidos, HTTPS en producción.');
  }
  origins.add(url.origin);
}
if (!production) {
  for (const host of ['localhost', '127.0.0.1']) {
    for (const localPort of [3000, 4173, 5173]) origins.add(`http://${host}:${localPort}`);
  }
}
const registration = process.env.PUBLIC_REGISTRATION;
if (registration !== undefined && !['true', 'false'].includes(registration)) {
  throw new Error('PUBLIC_REGISTRATION debe ser true o false.');
}
module.exports = {
  production, port, mongoUri, uploadDir: path.resolve(uploadDir), origins,
  publicRegistration: registration === undefined ? !production : registration === 'true'
};
