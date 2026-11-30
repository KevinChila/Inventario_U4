const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { upload } = require('../middleware/upload');

// Rutas de formulario de producto
router.get('/nuevo', productController.mostrarFormularioCrear);
router.get('/editar/:id', productController.mostrarFormularioEditar);

// Ruta para listar productos
router.get('/', productController.listarProductos);

// Ruta para crear producto con validación y carga de archivo
router.post('/crear', upload.single('imagen'), productController.crearProducto);

// Ruta para actualizar producto
router.post('/editar/:id', upload.single('imagen'), productController.editarProducto);
router.put('/editar/:id', productController.editarProducto);

// Ruta para eliminar producto
router.delete('/eliminar/:id', productController.eliminarProducto);

router.use((err,req,res,next)=>{res.status(400).render('products',{productos:[],errores:[{msg:err.code==='LIMIT_FILE_SIZE'?'Imagen demasiado grande (máx. 2 MB).':'Imagen no válida. Usa JPG, PNG o WebP de hasta 2 MB.'}]});});
module.exports = router;
