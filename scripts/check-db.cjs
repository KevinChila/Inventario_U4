const mongoose = require('mongoose');
require('../backend/utils/env');
mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/inventario', {serverSelectionTimeoutMS:5000}).then(async()=>{ console.log('MongoDB conectado:',mongoose.connection.name); await mongoose.disconnect(); }).catch(e=>{console.error('MongoDB no disponible:',e.message);process.exitCode=1});
