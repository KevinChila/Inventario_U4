const { production, port, mongoUri, uploadDir, origins } = require('./utils/config');
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');
const hbs = require('hbs');
const http = require('http');
const fs = require('node:fs/promises');
const { Server } = require('socket.io');
const productRoutes = require('./routes/productRoutes');
const authRoutes = require('./routes/authRoutes');
const apiAuthRoutes = require('./routes/apiAuthRoutes');
const apiProductRoutes = require('./routes/apiProductRoutes');
const { verifyToken } = require('./utils/jwt');
const app = express();
const server = http.createServer(app);
function allowedOrigin(origin, host, protocol) {
  return origin === undefined || origins.has(origin) || origin === `${protocol}://${host}`;
}
const io = new Server(server, {
  cors: { origin: (origin, done) => done(null, origins.has(origin)), methods: ['GET', 'POST'] },
  allowRequest: (req, done) => done(null, allowedOrigin(req.headers.origin, req.headers.host, production ? 'https' : 'http'))
});
app.set('io', io);
app.disable('x-powered-by');
if (production) app.set('trust proxy', 1);
app.use((req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    if (production || res.statusCode >= 500) console.log(JSON.stringify({
      event: 'http', method: req.method, status: res.statusCode,
      durationMs: Math.round(performance.now() - start)
    }));
  });
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  if (production && req.secure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.use(['/api', '/uploads'], (req, res, next) => {
  const origin = req.get('Origin');
  res.vary('Origin');
  res.set('Cache-Control', 'no-store');
  if (!allowedOrigin(origin, req.get('Host'), req.protocol)) {
    return res.status(403).json({error:{code:'ORIGIN_DENIED',message:'Origen no autorizado.'}});
  }
  if (origin && origins.has(origin)) res.set('Access-Control-Allow-Origin', origin);
  if (req.method === 'OPTIONS' && origin && req.get('Access-Control-Request-Method')) {
    res.set({
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600'
    });
    return res.sendStatus(204);
  }
  next();
});
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));
app.engine('hbs', (filename, { productos, producto, errores }, callback) => {
  // Keep render settings under application control. Templates are standalone HTML.
  hbs.__express(filename, { productos, producto, errores, layout: false, cache: production }, callback);
});
hbs.registerPartials(path.join(__dirname, 'views/partials'));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadDir, { index: false, redirect: false, cacheControl: false }));
const sessionMiddleware = session({ name:'inventario.sid', secret:process.env.SESSION_SECRET, resave:false, saveUninitialized:false, cookie:{ httpOnly:true, sameSite:'lax', secure:production, maxAge:8*60*60*1000 } });
app.use(['/login', '/register', '/logout', '/chat', '/productos'], (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
function auth(req,res,next){ if(req.session?.user)return next(); return res.redirect('/login'); }
app.get('/api/health',(req,res)=>res.status(mongoose.connection.readyState===1?200:503).json({data:{database:mongoose.connection.readyState===1?'connected':'disconnected'}}));
app.use('/api/auth',apiAuthRoutes);
app.use('/api/products',apiProductRoutes);
app.use(sessionMiddleware);
app.use('/',authRoutes);
app.use('/productos',auth,productRoutes);
const frontend=path.join(__dirname,'../frontend/dist');
app.use(express.static(frontend));
app.get('/',(req,res)=>require('node:fs').existsSync(path.join(frontend,'index.html'))?res.sendFile(path.join(frontend,'index.html')):res.redirect('/login'));
app.get(['/dashboard','/productos-spa','/productos-spa/{*path}','/cuenta','/acceso','/registro'],(req,res)=>res.sendFile(path.join(frontend,'index.html')));
io.use((socket,next)=>sessionMiddleware(socket.request,{},()=>{
  if(socket.request.session?.user){ socket.user={email:socket.request.session.user.email}; return next(); }
  try { const raw=socket.handshake.auth?.token; if(raw){socket.user=verifyToken(raw);return next();} } catch {}
  next(new Error('No autorizado'));
}));
io.on('connection',(socket)=>{
  if(socket.user.exp){const timeout=setTimeout(()=>socket.disconnect(true),Math.max(0,socket.user.exp*1000-Date.now()));socket.on('disconnect',()=>clearTimeout(timeout));}
  socket.on('mensaje',(input)=>{
    if(typeof input!=='string' || !input.trim() || input.length>1000) return;
    io.emit('mensaje',{autor:socket.user.email,texto:input.trim(),fecha:new Date().toISOString()});
  });
});
app.use((req,res)=>res.status(404).json({error:{code:'NOT_FOUND',message:'Ruta no encontrada.'}}));
app.use((err,req,res,next)=>{
  const status=err.status|| (err.name==='MulterError'?400:err.name==='ValidationError'?400:err.name==='CastError'?400:500);
  if (status >= 500) console.error('Error interno al procesar la solicitud.');
  const message = status >= 500 ? 'Error interno del servidor.' :
    err.type === 'entity.parse.failed' ? 'JSON no válido.' : err.message;
  res.status(status).json({error:{code:status>=500?'INTERNAL_ERROR':'VALIDATION_ERROR',message}});
});

if (require.main === module) {
  let stopping = false;
  async function shutdown(code) {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => process.exit(1), 10000);
    try {
      await io.close();
      await mongoose.disconnect();
    } catch {
      console.error('Error durante el cierre del servidor.');
      code = 1;
    } finally {
      clearTimeout(deadline);
      process.exitCode = code;
    }
  }
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void shutdown(0));
  mongoose.connection.on('connected', () => console.log('MongoDB conectado.'));
  mongoose.connection.on('disconnected', () => console.log('MongoDB desconectado.'));
  mongoose.connection.on('error', () => console.error('Error de conexión con MongoDB.'));
  async function start() {
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.access(uploadDir, require('node:fs').constants.W_OK);
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    if (stopping) return;
    const host = production ? '0.0.0.0' : '127.0.0.1';
    server.once('error', () => {
      console.error('No se pudo abrir el puerto del servidor.');
      void shutdown(1);
    });
    server.listen(port, host, () => console.log(`Servidor activo en ${host}:${port}`));
  }
  start().catch(() => {
    console.error('Falló el arranque del servidor. Revisa el almacenamiento y la conexión con MongoDB.');
    void shutdown(1);
  });
}
module.exports={app,server,io};
