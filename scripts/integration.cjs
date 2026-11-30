// Tests create only explicitly labelled records in a separate database.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const { uri, cleanUploads } = require('./test-environment.cjs').testEnvironment();
const mongoose=require('mongoose');
const {io:client}=require('socket.io-client');
const {server,io}=require('../backend/app');
const base='http://127.0.0.1:3001';
const results=[];let socket,token;
function ok(name){results.push({name,result:'PASS'});console.log('PASS',name)}
async function call(path,options={}){const response=await fetch(base+'/api'+path,{...options,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(!(options.body instanceof FormData)?{'Content-Type':'application/json'}:{}),...options.headers}});return {response,payload:response.status===204?null:await response.json()}}
async function run(){
  await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:5000});await new Promise(resolve=>server.listen(3001,'127.0.0.1',resolve));ok('MongoDB y backend reales');
  let r=await call('/products');assert.equal(r.response.status,401);ok('Productos protegidos mediante JWT');
  const email=`prueba-${Date.now()}@example.test`,password='PruebaInventario-2026';
  r=await call('/auth/register',{method:'POST',body:JSON.stringify({email,password})});assert.equal(r.response.status,201);ok('Registro');
  r=await call('/auth/login',{method:'POST',body:JSON.stringify({email,password:'incorrecta'})});assert.equal(r.response.status,401);ok('Rechazo de credenciales incorrectas');
  r=await call('/auth/login',{method:'POST',body:JSON.stringify({email,password})});assert.equal(r.response.status,200);token=r.payload.data.token;ok('Login JWT');
  socket=client(base,{auth:{token},transports:['websocket']});await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject)});ok('Socket.IO autenticado');
  const prefix=`Verificación ${Date.now()}`;const ids=[];
  for(let i=0;i<8;i++){
    const event=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('Evento no recibido')),4000);socket.once('product:created',data=>{clearTimeout(timeout);resolve(data)})});
    const body=new FormData();body.set('nombre',`${prefix} ${i}`);body.set('descripcion',`Producto de prueba real ${i}`);body.set('precio',String(i*10));
    if(i===0)body.set('imagen',new Blob([fs.readFileSync('frontend/public/icon-192.png')],{type:'image/png'}),'../inseguro.png');
    r=await call('/products',{method:'POST',body});assert.equal(r.response.status,201);ids.push(r.payload.data._id);assert.equal((await event).id,ids[i]);
    if(i===0){assert.match(r.payload.data.imagen,/^[0-9a-f-]{36}\.png$/);const img=await fetch(base+'/uploads/'+r.payload.data.imagen);assert.equal(img.status,200);assert.equal(img.headers.get('cache-control'),'no-store');}
  }
  ok('Creación, imagen PNG, nombre seguro, descarga y eventos de creación');
  r=await call('/products?'+new URLSearchParams({search:prefix,sort:'price_desc',limit:6,page:1}));assert.equal(r.payload.meta.total,8);assert.equal(r.payload.meta.pages,2);assert.equal(r.payload.data[0].precio,70);assert.equal(r.payload.data.length,6);ok('Búsqueda global, orden por precio y paginación');
  r=await call('/products?'+new URLSearchParams({search:prefix,sort:'oldest',limit:6,page:2}));assert.equal(r.payload.data.length,2);ok('Segunda página y orden cronológico');
  r=await call('/products?search='+encodeURIComponent('.*['));assert.equal(r.response.status,200);ok('Búsqueda trata expresiones regulares como texto');
  r=await call('/products/stats');assert.equal(r.response.status,200);assert.ok(r.payload.data.total>=8);assert.ok(r.payload.data.average>=0);assert.ok(r.payload.data.recent.length>0);ok('Dashboard con agregaciones y actividad reales');
  r=await call('/products/'+ids[0]);assert.equal(r.payload.data._id,ids[0]);ok('Detalle');
  let event=new Promise(resolve=>socket.once('product:updated',resolve));
  r=await call('/products/'+ids[0],{method:'PATCH',body:JSON.stringify({nombre:prefix+' editado',precio:17.5})});assert.equal(r.response.status,200);assert.equal(r.payload.data.precio,17.5);assert.equal((await event).id,ids[0]);ok('Edición y evento en tiempo real');
  const replace=new FormData();replace.set('imagen',new Blob([fs.readFileSync('frontend/public/icon-512.png')],{type:'image/png'}),'nueva.png');r=await call('/products/'+ids[0],{method:'PATCH',body:replace});assert.equal(r.response.status,200);ok('Reemplazo de imagen sin otros campos');
  r=await call('/products',{method:'POST',body:JSON.stringify({nombre:'Inválido',descripcion:'Prueba',precio:''})});assert.equal(r.response.status,400);ok('Validación de precio en backend');
  const invalid=new FormData();invalid.set('nombre','No guardar');invalid.set('descripcion','Prueba');invalid.set('precio','1');invalid.set('imagen',new Blob(['no es PNG'],{type:'image/png'}),'imagen.png');r=await call('/products',{method:'POST',body:invalid});assert.equal(r.response.status,400);ok('Rechazo de imagen con firma falsa');
  const large=new FormData();large.set('imagen',new Blob([new Uint8Array(2097153)],{type:'image/png'}),'grande.png');r=await call('/products',{method:'POST',body:large});assert.equal(r.response.status,400);ok('Límite de imagen de 2 MB');
  r=await call('/products/no-es-id');assert.equal(r.response.status,400);ok('Validación de identificadores');
  for(const id of ids){event=new Promise(resolve=>socket.once('product:deleted',resolve));r=await call('/products/'+id,{method:'DELETE'});assert.equal(r.response.status,204);assert.equal((await event).id,id)}ok('Eliminación HTTP 204 y eventos; limpieza exclusiva de productos de esta prueba');
  r=await call('/products/'+ids[0]);assert.equal(r.response.status,404);ok('Detalle eliminado devuelve 404');
  r=await call('/products',{headers:{Authorization:'Bearer invalido'}});assert.equal(r.response.status,401);ok('JWT inválido devuelve 401');
}
run().catch(e=>{console.error(e);results.push({name:'Error de integración',result:'FAIL',message:e.message});process.exitCode=1}).finally(async()=>{socket?.disconnect();await io.close();try{if(mongoose.connection.readyState===1)await mongoose.connection.dropDatabase()}finally{await mongoose.disconnect();cleanUploads();fs.mkdirSync('.local/test-results',{recursive:true});fs.writeFileSync('.local/test-results/integracion.json',JSON.stringify({executedAt:new Date().toISOString(),database:new URL(uri).pathname.slice(1),results},null,2));}});
