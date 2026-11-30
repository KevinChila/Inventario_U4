const User = require('../models/User');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');

// Mostrar la vista de inicio de sesión
const mostrarLogin = (req, res) => {
    res.render('login');
};

// Mostrar la vista de registro
const mostrarRegistro = (req, res) => {
    res.render('register');
};

// Registrar un nuevo usuario
const registrarUsuario = [
    body('email').isString().bail().trim().isLength({ max: 254 }).isEmail().withMessage('Email inválido'),
    body('password').isString().bail().isLength({ min: 6 }).bail()
        .custom(value => Buffer.byteLength(value) <= 72).withMessage('Contraseña de al menos 6 caracteres y hasta 72 bytes'),
    async (req, res) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.render('register', {
                errores: errores.array()
            });
        }

        try {
            const { email, password } = req.body;
            const hash = await bcrypt.hash(password, 10);
            const usuario = new User({ email, password: hash });
            await usuario.save();
            res.redirect('/login');
        } catch (error) {
            console.error('Error al registrar usuario anterior.');
            res.render('register', {
                errores: [{ msg: 'Error al registrar usuario' }]
            });
        }
    }
];

// Validar credenciales e iniciar sesión
const iniciarSesion = [
    body('email').isString().bail().trim().isLength({ max: 254 }).isEmail().withMessage('Email inválido'),
    body('password').isString().bail().notEmpty().bail()
        .custom(value => Buffer.byteLength(value) <= 72).withMessage('Contraseña inválida'),
    async (req, res) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.render('login', {
                errores: errores.array()
            });
        }

        try {
            const { email, password } = req.body;
            const usuario = await User.findOne({ email }).select('+password');

            if (!usuario) {
                return res.render('login', {
                    errores: [{ msg: 'Credenciales incorrectas' }]
                });
            }

            const valido = await bcrypt.compare(password, usuario.password);

            if (!valido) {
                return res.render('login', {
                    errores: [{ msg: 'Credenciales incorrectas' }]
                });
            }

            await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
            req.session.user = { id: usuario.id, email: usuario.email };
            await new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
            res.redirect('/productos');
        } catch (error) {
            console.error('Error al iniciar una sesión anterior.');
            res.render('login', {
                errores: [{ msg: 'Error al iniciar sesión' }]
            });
        }
    }
];

// Cerrar la sesión de usuario
const cerrarSesion = (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).send('No se pudo cerrar la sesión.');
        res.clearCookie('inventario.sid');
        res.redirect('/login');
    });
};

// Renderizar la vista de chat
const mostrarChat = (req, res) => {
    res.render('chat');
};

module.exports = {
    mostrarLogin,
    mostrarRegistro,
    registrarUsuario,
    iniciarSesion,
    cerrarSesion,
    mostrarChat
};
