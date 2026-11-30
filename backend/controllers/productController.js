const Producto = require('../models/Product');
const { body, validationResult } = require('express-validator');
const { saveImage, removeImage } = require('../middleware/upload');

// Mostrar formulario para crear un producto
const mostrarFormularioCrear = (req, res) => {
    res.render('form');
};

// Mostrar formulario para editar un producto
const mostrarFormularioEditar = async (req, res) => {
    try {
        const producto = await Producto.findById(req.params.id);
        if (!producto) {
            return res.redirect('/productos');
        }
        res.render('edit', { producto });
    } catch (error) {
        console.error('Error al abrir el formulario de producto.');
        res.redirect('/productos');
    }
};

// Obtener y renderizar la lista de productos
const listarProductos = async (req, res) => {
    try {
        const productos = await Producto.find();
        res.render('products', { productos });
    } catch (error) {
        console.error('Error al consultar el catálogo anterior.');
        res.status(500).send('Error al obtener productos');
    }
};

// Validar datos y crear un nuevo producto
const crearProducto = [
    // Validación de campos del formulario
    body('nombre').notEmpty().withMessage('Nombre obligatorio'),
    body('precio').isNumeric().withMessage('Precio debe ser numérico'),
    body('descripcion').notEmpty().withMessage('Descripción obligatoria'),

    async (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            const productos = await Producto.find();
            return res.render('products', {
                productos,
                errores: errores.array()
            });
        }

        let image;
        try {
            image = await saveImage(req.file);
            const producto = new Producto({
                nombre: req.body.nombre,
                precio: req.body.precio,
                descripcion: req.body.descripcion,
                imagen: image || ''
            });

            await producto.save();
            image = undefined;
            req.app.get('io').emit('product:created',{id:producto.id,nombre:producto.nombre});
            res.redirect('/productos');
        } catch (error) {
            await removeImage(image);
            if (error.status === 400) return next(error);
            console.error('Error al crear un producto anterior.');
            const productos = await Producto.find();
            res.render('products', {
                productos,
                errores: [{ msg: 'Error al crear producto' }]
            });
        }
    }
];

// Validar datos y actualizar un producto
const editarProducto = [
    body('nombre').notEmpty().withMessage('Nombre obligatorio'),
    body('precio').isNumeric().withMessage('Precio debe ser numérico'),
    body('descripcion').notEmpty().withMessage('Descripción obligatoria'),

    async (req, res, next) => {
        const errores = validationResult(req);
        let image;

        try {
            const productoExistente = await Producto.findById(req.params.id);
            if (!productoExistente) {
                return res.redirect('/productos');
            }

            if (!errores.isEmpty()) {
                const producto = {
                    _id: req.params.id,
                    nombre: req.body.nombre,
                    precio: req.body.precio,
                    descripcion: req.body.descripcion,
                    imagen: productoExistente.imagen
                };
                return res.render('edit', {
                    producto,
                    errores: errores.array()
                });
            }

            const datosActualizados = {
                nombre: req.body.nombre,
                precio: req.body.precio,
                descripcion: req.body.descripcion
            };

            image = await saveImage(req.file);
            if (image) datosActualizados.imagen = image;
            const previous = await Producto.findByIdAndUpdate(req.params.id, datosActualizados, { runValidators: true });
            if (!previous) {
                await removeImage(image);
                return res.redirect('/productos');
            }
            if (image) await removeImage(previous.imagen);
            image = undefined;
            req.app.get('io').emit('product:updated',{id:req.params.id,nombre:datosActualizados.nombre});
            res.redirect('/productos');
        } catch (error) {
            await removeImage(image);
            if (error.status === 400) return next(error);
            console.error('Error al actualizar un producto anterior.');
            res.status(500).send('Error al actualizar producto');
        }
    }
];

// Eliminar un producto existente
const eliminarProducto = async (req, res) => {
    try {
        const product = await Producto.findByIdAndDelete(req.params.id);
        if (product) await removeImage(product.imagen);
        req.app.get('io').emit('product:deleted',{id:req.params.id});
        res.send('Producto eliminado');
    } catch (error) {
        console.error('Error al eliminar un producto anterior.');
        res.status(500).send('Error al eliminar producto');
    }
};

module.exports = {
    mostrarFormularioCrear,
    mostrarFormularioEditar,
    listarProductos,
    crearProducto,
    editarProducto,
    eliminarProducto
};
