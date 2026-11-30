const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const { testEnvironment, availablePort } = require('./test-environment.cjs');
const { uri, cleanUploads } = testEnvironment();
const mongoose = require('mongoose');
const results=[],errors=[];
let root;
const {spawn}=require('node:child_process');
let serverProcess, context, profileDir;
const email=`evidencia-${Date.now()}@example.test`,password='EvidenciaInventario2026';
const out='.local/test-results';
const ok=name=>{results.push({name,result:'PASS'});console.log('PASS',name)};
async function run(){
  const port = await availablePort();
  root = 'http://127.0.0.1:' + port;
  serverProcess = spawn(process.execPath, ['backend/app.js'], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true
  });
  let output = '';
  serverProcess.stdout.on('data', chunk => { output += chunk; });
  for (let i = 0; i < 40 && !output.includes(`Servidor activo en 127.0.0.1:${port}`); i++) {
    if (serverProcess.exitCode !== null) break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(output.includes(`Servidor activo en 127.0.0.1:${port}`), 'El backend aislado no inició.');
  assert.equal((await fetch(root + '/api/health')).status, 200);
  profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inventario-edge-'));
  context = await chromium.launchPersistentContext(profileDir, {
    channel: 'msedge', headless: true, viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1
  });
  const page = context.pages()[0] || await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'/acceso');await page.getByRole('heading',{name:'Bienvenido de nuevo'}).waitFor();
  await page.screenshot({path:out+'/01-login.png',fullPage:true});ok('Login renderizado en producción');
  await page.getByRole('link',{name:'Crea una cuenta'}).click();
  await page.getByLabel('Correo electrónico').fill(email);await page.getByLabel('Contraseña',{exact:true}).fill(password);await page.getByLabel('Confirmar contraseña').fill(password);
  await page.screenshot({path:out+'/02-registro.png',fullPage:true});await page.getByRole('button',{name:'Crear cuenta',exact:true}).click();await page.waitForURL('**/dashboard');await page.getByText('Precio promedio',{exact:true}).waitFor();ok('Registro y login desde formularios reales');
  await page.getByRole('link',{name:'Productos',exact:true}).click();await page.getByRole('link',{name:'Nuevo producto',exact:true}).click();
  await page.getByLabel('Nombre del producto').fill('Monitor de verificación');await page.getByLabel('Descripción *').fill('Producto registrado durante la verificación funcional. Pantalla para estación de trabajo.');await page.getByLabel('Precio en dólares').fill('189.9');
  await page.locator('#image').setInputFiles('frontend/public/icon-512.png');await page.screenshot({path:out+'/03-nuevo-producto.png',fullPage:true});
  await page.getByRole('button',{name:'Crear producto',exact:true}).click();await page.waitForURL('**/productos-spa');await page.getByRole('heading',{name:'Monitor de verificación',exact:true}).waitFor();ok('Creación e imagen desde la interfaz');
  const auth=await page.evaluate(()=>({token:sessionStorage.getItem('token'),user:JSON.parse(sessionStorage.getItem('user'))}));
  const fixtures=[['Teclado de verificación',39.5],['Mouse de verificación',24.9],['Lámpara de verificación',29.99],['Auriculares de verificación',59.9],['Soporte de verificación',34],['Cámara de verificación',79.95],['Adaptador de verificación',16.5]];
  for(const [nombre,precio]of fixtures){const r=await context.request.post(root+'/api/products',{headers:{Authorization:'Bearer '+auth.token},data:{nombre,descripcion:'Registro de verificación funcional; no es inventario del usuario.',precio}});assert.equal(r.status(),201)}
  await page.getByText('8', {exact:true}).first().waitFor();await page.screenshot({path:out+'/04-productos.png',fullPage:true});ok('Listado recibe altas externas por Socket.IO');
  await page.getByLabel('Buscar por nombre o descripción').fill('Monitor de verificación');await page.waitForTimeout(600);await page.getByRole('heading',{name:'Monitor de verificación',exact:true}).waitFor();assert.equal(await page.locator('.product-card').count(),1);ok('Búsqueda global desde la interfaz');
  await page.getByRole('heading',{name:'Monitor de verificación',exact:true}).getByRole('link').click();await page.getByRole('heading',{name:'Detalle del producto'}).waitFor();await page.getByRole('link',{name:'Editar producto',exact:true}).click();await page.getByLabel('Nombre del producto').waitFor();await page.getByLabel('Precio en dólares').fill('179.9');await page.screenshot({path:out+'/05-editar.png',fullPage:true});await page.getByRole('button',{name:'Guardar cambios'}).click();await page.waitForURL('**/productos-spa');ok('Detalle y edición desde interfaz');
  await page.getByLabel('Ordenar por').selectOption('price_asc');await page.waitForTimeout(500);await page.getByRole('button',{name:'Siguiente',exact:true}).click();await page.waitForTimeout(500);assert.equal(await page.locator('.product-card').count(),2);ok('Ordenamiento y segunda página desde interfaz');
  await page.getByLabel('Mostrar',{exact:true}).selectOption('12');await page.waitForTimeout(500);assert.equal(await page.locator('.product-card').count(),8);ok('Tamaño de página configurable');
  await page.getByRole('button',{name:'Acciones de Adaptador de verificación',exact:true}).click();await page.getByRole('button',{name:'Eliminar',exact:true}).click();await page.getByRole('dialog').waitFor();await page.screenshot({path:out+'/06-confirmacion-eliminar.png',fullPage:true});
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.closest('dialog')!==null),true);await page.getByRole('button',{name:'Sí, eliminar'}).click();await page.getByRole('dialog').waitFor({state:'detached'});await page.waitForTimeout(500);assert.equal(await page.locator('.product-card').count(),7);ok('Confirmación accesible y eliminación desde interfaz');
  await page.getByRole('link',{name:'Dashboard',exact:true}).click();await page.getByText('Precio promedio',{exact:true}).waitFor();await page.screenshot({path:out+'/07-dashboard.png',fullPage:true});
  await page.getByRole('button',{name:'Tema oscuro',exact:true}).click();await page.screenshot({path:out+'/08-dashboard-oscuro.png',fullPage:true});await page.getByRole('button',{name:'Tema claro',exact:true}).click();ok('Dashboard real y selector de tema');
  for(const width of [375,320]){await page.setViewportSize({width,height:900});await page.getByRole('button',{name:'Abrir navegación'}).click();await page.getByRole('link',{name:'Productos',exact:true}).click();await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:out+`/09-responsive-${width}.png`,fullPage:true});await page.getByRole('button',{name:'Abrir navegación'}).click();await page.screenshot({path:out+`/10-menu-${width}.png`,fullPage:true});await page.getByRole('button',{name:'Cerrar navegación'}).click();ok(`Responsive ${width}px sin desbordamiento y menú móvil`)}
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);ok('Service worker activo y controlando la página');
  const manifest=await context.request.get(root+'/manifest.webmanifest');const m=await manifest.json();assert.equal(m.display,'standalone');assert.ok(m.icons.some(i=>i.sizes==='512x512'));await page.screenshot({path:out+'/11-pwa.png',fullPage:true});ok('Manifest, iconos y app shell en producción');
  const devtools = await context.newCDPSession(page);
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
  await devtools.detach();
  ok('Edge reconoce la PWA como instalable');
  const cacheUrls=await page.evaluate(async()=>{const urls=[];for(const key of await caches.keys()){for(const req of await(await caches.open(key)).keys())urls.push(req.url)}return urls});assert.ok(cacheUrls.length>10);assert.ok(cacheUrls.every(url=>!url.includes('/api/')&&!url.includes('/uploads/')&&!url.includes('/socket.io/')));fs.writeFileSync(out+'/cache-pwa.json',JSON.stringify({keys:cacheUrls},null,2));ok('Cache Storage sin API privada, imágenes subidas ni Socket.IO');
  await context.setOffline(true);await page.reload();await page.getByText('Sin conexión. La interfaz está disponible; las operaciones requieren conexión.').waitFor();await page.getByRole('heading',{name:'Productos',exact:false}).first().waitFor();await page.screenshot({path:out+'/12-offline.png',fullPage:true});assert.equal(await page.getByRole('link',{name:'Nuevo producto',exact:true}).getAttribute('aria-disabled'),'true');ok('App shell abre offline y deshabilita operaciones');
  await context.setOffline(false);await page.reload();await page.getByRole('heading',{name:'Cámara de verificación',exact:true}).waitFor();ok('Recuperación tras volver online');
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();await page.waitForURL('**/acceso');await page.getByLabel('Correo electrónico').fill(email);await page.getByLabel('Contraseña',{exact:true}).fill(password);await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await page.waitForURL('**/dashboard');ok('Logout y login posterior');
  assert.deepEqual(errors,[]);ok('Sin errores JavaScript no controlados');
}
fs.mkdirSync(out,{recursive:true});run().catch(e=>{console.error(e);results.push({name:'Error de navegador',result:'FAIL',message:e.message});process.exitCode=1}).finally(async()=>{
  fs.writeFileSync(out+'/navegador.json',JSON.stringify({executedAt:new Date().toISOString(),results,errors},null,2));
  await context?.close();
  if (profileDir) fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 5 });
  if (serverProcess?.exitCode === null && !serverProcess.signalCode) {
    await new Promise(resolve => { serverProcess.once('exit', resolve); serverProcess.kill(); });
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
    cleanUploads();
  }
});
