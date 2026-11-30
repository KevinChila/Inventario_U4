const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const mongoose = require('mongoose');

const fields = new Set(['_id', 'nombre', 'descripcion', 'precio', 'imagen', 'createdAt', 'updatedAt', '__v']);
const privatePattern = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:gmail|whatsapp|contrase[ñn]a|c[ée]dula|pasaporte|domicilio|token)\b|(?:\+?\d[\s().-]*){9,}/i;
const digest = data => createHash('sha256').update(data).digest('hex');
const canonical = doc => JSON.stringify(Object.fromEntries(Object.keys(doc).sort().map(key => [key, doc[key]])));
let phase = 'configuración';

async function connect(uri) {
  return mongoose.createConnection(uri, { serverSelectionTimeoutMS: 7000 }).asPromise();
}

function runTool(tool, args) {
  const exe = path.join(process.env.DBTOOLS_BIN, tool + '.exe');
  execFileSync(exe, args, { stdio: 'ignore', timeout: 120000 });
}

async function products(connection) {
  return connection.collection('productos').find().sort({ _id: 1 }).toArray();
}

function review(documents, uploadDir) {
  const images = new Map();
  for (const doc of documents) {
    assert.ok(Object.keys(doc).every(key => fields.has(key)));
    assert.ok(doc._id instanceof mongoose.Types.ObjectId);
    assert.ok(typeof doc.nombre === 'string' && doc.nombre.trim() && doc.nombre.length <= 120);
    assert.ok(typeof doc.descripcion === 'string' && doc.descripcion.trim() && doc.descripcion.length <= 1000);
    assert.ok(typeof doc.precio === 'number' && Number.isFinite(doc.precio) && doc.precio >= 0);
    assert.ok(!privatePattern.test([doc.nombre, doc.descripcion, doc.imagen].join(' ')));
    if (!doc.imagen) continue;
    assert.ok(typeof doc.imagen === 'string' && /^[^/\\:]+\.(?:png|jpe?g|webp|gif)$/i.test(doc.imagen));
    const filename = path.join(uploadDir, doc.imagen);
    assert.ok(fs.lstatSync(filename).isFile());
    images.set(doc.imagen, digest(fs.readFileSync(filename)));
  }
  return images;
}

function localBackup(local, docs, images, uploadDir) {
  const root = path.join(process.env.LOCALAPPDATA, 'InventarioU4', 'backups');
  const folder = path.join(root, 'local-' + new Date().toISOString().replace(/[:.]/g, '-'));
  const imageFolder = path.join(folder, 'imagenes');
  fs.mkdirSync(root, { recursive: true });
  fs.mkdirSync(folder);
  fs.mkdirSync(imageFolder);
  const archive = path.join(folder, 'productos.archive.gz');
  runTool('mongodump', ['--uri', process.env.LOCAL_MONGO_URI, '--collection', 'productos', '--archive=' + archive, '--gzip']);
  const copied = [];
  for (const [name, sha256] of images) {
    const saved = path.join(imageFolder, name);
    fs.copyFileSync(path.join(uploadDir, name), saved, fs.constants.COPYFILE_EXCL);
    assert.equal(digest(fs.readFileSync(saved)), sha256);
    copied.push({ name, sha256 });
  }
  const result = {
    createdAt: new Date().toISOString(), database: local.name, products: docs.length, images: images.size,
    bytes: fs.statSync(archive).size, sha256: digest(fs.readFileSync(archive)),
    sourceSHA256: digest(docs.map(canonical).join('\n'))
  };
  assert.ok(result.bytes > 0);
  fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ ...result, files: copied }, null, 2));
  console.log(JSON.stringify({ ...result, folder }));
}

function verifyBackup(folder, docs, images) {
  const backup = JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
  const archive = path.join(folder, 'productos.archive.gz');
  assert.equal(backup.sourceSHA256, digest(docs.map(canonical).join('\n')));
  assert.equal(backup.sha256, digest(fs.readFileSync(archive)));
  assert.equal(backup.files.length, images.size);
  for (const file of backup.files) {
    assert.equal(file.sha256, images.get(file.name));
    assert.equal(file.sha256, digest(fs.readFileSync(path.join(folder, 'imagenes', file.name))));
  }
  return archive;
}

async function restoreLocal(local, original, images) {
  phase = 'restauración local aislada';
  const archive = verifyBackup(process.env.LOCAL_BACKUP_DIR, original, images);
  const name = 'inventario_restore_u4_' + randomUUID().replaceAll('-', '');
  const databases = await local.getClient().db('admin').admin().listDatabases({ nameOnly: true });
  assert.ok(!databases.databases.some(database => database.name === name));
  const base = new URL(process.env.LOCAL_MONGO_URI);
  assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname));
  assert.ok(!base.username && !base.password);
  base.pathname = '/' + name;
  const target = await connect(base.toString());
  assert.equal(target.name, name);
  try {
    runTool('mongorestore', ['--uri', base.toString(), '--archive=' + archive, '--gzip',
      '--nsInclude=' + local.name + '.productos',
      '--nsFrom=' + local.name + '.productos', '--nsTo=' + name + '.productos']);
    const restored = await products(target);
    assert.deepEqual(restored.map(canonical), original.map(canonical));
    assert.deepEqual(await target.collection('productos').indexes(), await local.collection('productos').indexes());
    console.log(JSON.stringify({ database: name, productsRestored: restored.length, imagesVerified: images.size, indexesMatch: true }));
  } finally {
    await target.dropDatabase();
    await target.close();
  }
  assert.deepEqual((await products(local)).map(canonical), original.map(canonical));
  console.log(JSON.stringify({ temporaryDatabaseRemoved: true, originalUnchanged: true }));
}

async function catalog(connection) {
  const names = (await connection.db.listCollections({}, { nameOnly: true }).toArray()).map(item => item.name).sort();
  const result = {};
  for (const name of names) {
    const collection = connection.collection(name);
    const docs = await collection.find().sort({ _id: 1 }).toArray();
    const indexes = (await collection.indexes()).map(({ v, ns, ...definition }) => definition)
      .sort((left, right) => left.name.localeCompare(right.name));
    result[name] = { count: docs.length, sha256: digest(docs.map(canonical).join('\n')), indexes };
  }
  return result;
}

async function backupAtlas(local, atlas, docs, images) {
  phase = 'respaldo lógico Atlas';
  const sourceBackup = process.env.LOCAL_BACKUP_DIR;
  verifyBackup(sourceBackup, docs, images);
  const folder = path.join(path.dirname(sourceBackup), 'atlas-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(folder);
  fs.mkdirSync(path.join(folder, 'imagenes'));
  for (const [name, sha256] of images) {
    const copied = path.join(folder, 'imagenes', name);
    fs.copyFileSync(path.join(sourceBackup, 'imagenes', name), copied, fs.constants.COPYFILE_EXCL);
    assert.equal(digest(fs.readFileSync(copied)), sha256);
  }
  const before = await catalog(atlas);
  assert.equal(before.productos?.count, docs.length);
  const archive = path.join(folder, 'inventario.archive.gz');
  const config = path.join(folder, 'mongodump.private.yml');
  try {
    fs.writeFileSync(config, 'uri: ' + JSON.stringify(process.env.MONGODB_URI) + '\n', { flag: 'wx' });
    runTool('mongodump', ['--config=' + config, '--archive=' + archive, '--gzip']);
  } finally {
    fs.rmSync(config, { force: true });
  }
  assert.deepEqual(await catalog(atlas), before);
  const sha256 = digest(fs.readFileSync(archive));
  const bytes = fs.statSync(archive).size;
  assert.ok(bytes > 0);
  const counts = Object.fromEntries(Object.entries(before).map(([name, info]) => [name, info.count]));
  fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({
    createdAt: new Date().toISOString(), sha256, bytes, counts, images: images.size
  }, null, 2));
  console.log(JSON.stringify({ folder, bytes, sha256, counts, images: images.size }));

  phase = 'restauración aislada del respaldo de Atlas';
  const name = 'inventario_atlas_restore_' + randomUUID().replaceAll('-', '');
  const databases = await local.getClient().db('admin').admin().listDatabases({ nameOnly: true });
  assert.ok(!databases.databases.some(database => database.name === name));
  const base = new URL(process.env.LOCAL_MONGO_URI);
  assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname) && !base.username && !base.password);
  base.pathname = '/' + name;
  const target = await connect(base.toString());
  assert.equal(target.name, name);
  try {
    runTool('mongorestore', ['--uri', base.toString(), '--archive=' + archive, '--gzip',
      '--nsInclude=inventario.*', '--nsFrom=inventario.*', '--nsTo=' + name + '.*']);
    assert.deepEqual(await catalog(target), before);
    for (const [filename, hash] of images) {
      assert.equal(digest(fs.readFileSync(path.join(folder, 'imagenes', filename))), hash);
    }
    console.log(JSON.stringify({ database: name, restoredCollections: counts, documentsMatch: true, indexesMatch: true, imagesMatch: true }));
  } finally {
    await target.dropDatabase();
    await target.close();
  }
  assert.deepEqual((await products(local)).map(canonical), docs.map(canonical));
  console.log(JSON.stringify({ temporaryDatabaseRemoved: true, originalUnchanged: true }));
}

async function main() {
  const action = process.argv[2];
  assert.ok(['backup-local', 'restore-local', 'check-atlas', 'migrate', 'backup-atlas'].includes(action));
  const local = await connect(process.env.LOCAL_MONGO_URI);
  let atlas;
  try {
    const docs = await products(local);
    const uploadDir = process.env.SOURCE_UPLOAD_DIR;
    const images = review(docs, uploadDir);
    if (action === 'backup-local') {
      assert.match(process.env.LOCAL_MONGO_URI, /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[\w-]+$/);
      localBackup(local, docs, images, uploadDir);
      return;
    }
    if (action === 'restore-local') {
      await restoreLocal(local, docs, images);
      return;
    }
    const target = new URL(process.env.MONGODB_URI);
    assert.equal(target.protocol, 'mongodb+srv:');
    assert.equal(target.username, 'inventario_app');
    assert.equal(target.hostname, process.env.ATLAS_EXPECTED_HOST);
    assert.equal(target.pathname, '/inventario');
    assert.equal(target.searchParams.get('tls'), 'true');
    assert.ok(target.password && target.password !== '%3Cdb_password%3E');
    assert.ok(!['tlsInsecure', 'tlsAllowInvalidCertificates', 'tlsAllowInvalidHostnames', 'ssl', 'directConnection'].some(key => target.searchParams.has(key)));
    phase = 'conexión y autenticación';
    atlas = await connect(process.env.MONGODB_URI);
    assert.equal(atlas.name, 'inventario');
    await atlas.db.command({ ping: 1 });
    phase = 'roles';
    const connection = await atlas.db.command({ connectionStatus: 1 });
    assert.deepEqual(connection.authInfo.authenticatedUserRoles, [{ role: 'readWrite', db: 'inventario' }]);
    phase = 'restricción fuera de inventario';
    const other = atlas.getClient().db('inventario_prueba_sin_permiso').collection('verificacion');
    const unauthorized = error => error.code === 13 ||
      (error.code === 8000 && /not authorized|unauthorized|not allowed/i.test(error.message));
    await assert.rejects(other.findOne({ _id: 'verificacion-u4' }), unauthorized);
    await assert.rejects(other.updateOne({ _id: 'verificacion-u4' }, { $set: { check: true } }, { upsert: false }), unauthorized);
    phase = 'lectura y migración del catálogo';
    const existing = await products(atlas);
    console.log(JSON.stringify({ tls: true, database: atlas.name, role: 'readWrite', outsideReadDenied: true, outsideWriteDenied: true, destinationProducts: existing.length }));
    if (action === 'backup-atlas') {
      assert.deepEqual(existing.map(canonical), docs.map(canonical));
      await backupAtlas(local, atlas, docs, images);
      return;
    }
    if (action !== 'migrate') return;
    verifyBackup(process.env.LOCAL_BACKUP_DIR, docs, images);
    const byId = new Map(docs.map(doc => [String(doc._id), doc]));
    for (const doc of existing) {
      const source = byId.get(String(doc._id));
      if (!source || canonical(source) !== canonical(doc)) throw new Error('Destino con datos diferentes.');
    }
    const collection = atlas.collection('productos');
    let inserted = 0;
    for (const doc of docs) {
      const result = await collection.updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true });
      inserted += result.upsertedCount;
    }
    const migrated = await products(atlas);
    assert.deepEqual(migrated.map(canonical), docs.map(canonical));
    assert.deepEqual((await products(local)).map(canonical), docs.map(canonical));
    console.log(JSON.stringify({ origin: docs.length, inserted, identicalPreviously: docs.length - inserted, differences: 0 }));
  } finally {
    await Promise.all([local.close(), atlas?.close()]);
  }
}

main().catch(error => {
  const category = /bad auth|authentication failed/i.test(error.message) ? 'autenticación rechazada' :
    /not authorized|unauthorized/i.test(error.message) ? 'operación no autorizada' : 'fallo';
  console.error('Operación Atlas detenida:', phase, category, error.code || error.name);
  process.exitCode = 1;
});
