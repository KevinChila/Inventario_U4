const fs=require('node:fs');const assert=require('node:assert/strict');
const { uri, cleanUploads } = require('./test-environment.cjs').testEnvironment();
const mongoose=require('mongoose');const {server,io}=require('../backend/app');
const base='http://127.0.0.1:3003';const results=[];
const ok=name=>{console.log('PASS',name);results.push({name,result:'PASS'})};
async function run(){
  await mongoose.connect(uri);await new Promise(r=>server.listen(3003,'127.0.0.1',r));
  const email=`legacy-${Date.now()}@example.test`,password='LegacyVerificacion2026';
  let r=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});assert.equal(r.status,201);
  r=await fetch(base+'/login',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email,password}),redirect:'manual'});assert.equal(r.status,302);const cookie=r.headers.get('set-cookie').split(';')[0];ok('Login Handlebars por sesión');
  r=await fetch(base+'/productos',{headers:{Cookie:cookie}});assert.equal(r.status,200);assert.ok((await r.text()).includes('Lista de Productos'));ok('Listado Handlebars conservado');
  r=await fetch(base+'/productos/nuevo',{headers:{Cookie:cookie}});assert.equal(r.status,200);ok('Formulario Handlebars conservado');
  const form=new FormData();const nombre='Prueba legacy '+Date.now();form.set('nombre',nombre);form.set('descripcion','Producto exclusivo de prueba legacy');form.set('precio','5');form.set('imagen',new Blob([fs.readFileSync('frontend/public/icon-192.png')],{type:'image/png'}),'../inseguro.png');
  r=await fetch(base+'/productos/crear',{method:'POST',headers:{Cookie:cookie},body:form,redirect:'manual'});assert.equal(r.status,302);const Product=require('../backend/models/Product');const product=await Product.findOne({nombre});assert.ok(product);assert.match(product.imagen,/^[0-9a-f-]{36}\.png$/);ok('Creación legacy con cargador seguro');
  r=await fetch(base+'/productos/editar/'+product.id,{headers:{Cookie:cookie}});assert.equal(r.status,200);ok('Vista de edición legacy');
  r=await fetch(base+'/productos/editar/'+product.id,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({nombre,descripcion:'Editado durante prueba legacy',precio:'7'}),redirect:'manual'});assert.equal(r.status,302);assert.equal((await Product.findById(product.id)).precio,7);ok('Edición legacy');
  r=await fetch(base+'/chat',{headers:{Cookie:cookie}});assert.equal(r.status,200);ok('Vista de chat conservada');
  r=await fetch(base+'/productos/eliminar/'+product.id,{method:'DELETE',headers:{Cookie:cookie}});assert.equal(r.status,200);assert.equal(await Product.findById(product.id),null);const {removeImage}=require('../backend/middleware/upload');await removeImage(product.imagen);ok('Eliminación del producto exclusivo de prueba legacy');
}
run().catch(e=>{console.error(e);results.push({name:'Error legacy',result:'FAIL',message:e.message});process.exitCode=1}).finally(async()=>{await io.close();try{if(mongoose.connection.readyState===1)await mongoose.connection.dropDatabase()}finally{await mongoose.disconnect();cleanUploads();fs.mkdirSync('.local/test-results',{recursive:true});fs.writeFileSync('.local/test-results/legacy.json',JSON.stringify({executedAt:new Date().toISOString(),results},null,2));}});
