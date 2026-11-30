const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { uploadDir: directory } = require('../utils/config');
const upload = multer({storage:multer.memoryStorage(), limits:{fileSize:2*1024*1024, files:1, fields:3}, fileFilter(req,file,cb){
  if (!['image/png','image/jpeg','image/webp'].includes(file.mimetype)) return cb(Object.assign(new Error('Solo se permiten imágenes PNG, JPG o WebP.'),{status:400}));
  cb(null,true);
}});
async function saveImage(file) {
  if (!file) return undefined;
  const b=file.buffer;
  const type=b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'png':b[0]===255&&b[1]===216&&b[2]===255?'jpg':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null;
  const expected={png:'image/png',jpg:'image/jpeg',webp:'image/webp'};
  if (!type || expected[type]!==file.mimetype) throw Object.assign(new Error('El contenido de la imagen no es válido.'),{status:400});
  await fs.mkdir(directory,{recursive:true});
  const name=`${randomUUID()}.${type}`;
  await fs.writeFile(path.join(directory,name),b,{flag:'wx'});
  return name;
}
async function removeImage(name) {
  // Only delete generated files; preserve legacy files.
  if (/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(name||'')) await fs.unlink(path.join(directory,name)).catch(()=>{});
}
module.exports={upload,saveImage,removeImage};
