const fs=require('node:fs');const crypto=require('node:crypto');
if(!fs.existsSync('backend/.env')){fs.writeFileSync('backend/.env',`PORT=3000\nMONGODB_URI=mongodb://127.0.0.1:27017/inventario\nSESSION_SECRET=${crypto.randomBytes(48).toString('hex')}\nJWT_SECRET=${crypto.randomBytes(48).toString('hex')}\nNODE_ENV=development\n`);console.log('backend/.env creado con secretos aleatorios.')}else console.log('Se conserva backend/.env existente.');
fs.mkdirSync('backend/uploads',{recursive:true});
