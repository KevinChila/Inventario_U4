# Inventario U4

Aplicación de una sola página que consume la API REST de la unidad anterior con Express y MongoDB. Incluye autenticación JWT, dashboard, CRUD con imágenes, búsqueda, paginación y actualizaciones con Socket.IO.

Proyecto de la Unidad 4 de Aplicaciones Web de la Universidad Politécnica Salesiana. La configuración de producción está preparada para publicar el frontend en Netlify, la API en Railway y los datos en MongoDB Atlas. La aplicación está verificada localmente y el despliegue en esos servicios está pendiente.

## Ejecutar

Requiere Node.js 22.12 o superior y MongoDB Community Server.

```powershell
npm ci
npm run setup
npm run dev
```

Abrir [http://127.0.0.1:5173](http://127.0.0.1:5173). Si MongoDB no está activo, ejecutar `npm run db:local` en otra terminal. `setup` crea `backend/.env` sin sobrescribir uno existente; no publicar sus secretos.

Ejecutar la instalación y los scripts desde la raíz del repositorio. El `package-lock.json` raíz fija las dependencias de ambos workspaces. Se conserva el lockfile histórico de `backend/` para instalaciones independientes. Railway y Netlify deben usar la raíz.

## Cumplimiento de la actividad y la rúbrica

### 1. Arquitectura de componentes

Vue Router permite navegar sin recargar el documento y protege las vistas con sesión. Las vistas coordinan las consultas; los componentes presentan información y comunican acciones mediante eventos:

| Componente | Recibe por props | Emite |
| --- | --- | --- |
| `ProductCard` | Producto y estado deshabilitado | `delete` |
| `ConfirmDialog` | Producto, estado de operación y error | `confirm`, `cancel` |
| `ResourceState` | Carga, error, vacío y mensaje | `retry` |

Las props no se modifican. Pinia comparte autenticación y avisos; formularios, filtros y paginación mantienen su estado local. Ejemplo abreviado de lista con clave estable y evento hacia la vista:

```vue
<ProductCard v-for="p in data.data" :key="p._id"
  :product="p" @delete="p => selected = p" />
```

### 2. Consumo de API y manejo de estados

`frontend/src/services/http.js` centraliza Fetch, agrega el JWT, comprueba `response.ok`, admite HTTP 204 y maneja errores HTTP y de conexión. Un HTTP 401 cierra la sesión.

```js
const { data } = await request('/products') // Consulta /api/products
```

`useResource` usa `AbortController` y una versión de petición: cancela la anterior e ignora respuestas tardías, incluso si la cancelación no se respeta.

```js
const current = ++version
controller?.abort()
// Tras consultar con la nueva señal:
if (current === version) data.value = result
```

Los formularios validan los datos. `ResourceState` muestra skeletons de carga, mensajes vacíos y errores con reintento; las operaciones correctas muestran toasts. MongoDB ejecuta búsqueda, ordenamiento y paginación sobre todo el catálogo.

### 3. PWA, responsive y accesibilidad

`frontend/vite.config.js` define el manifest con nombre, iconos de 192 y 512 píxeles y modo `standalone`. `vite-plugin-pwa` genera el service worker de producción.

La estrategia **app shell** precachea solo HTML, CSS, JavaScript e iconos para abrir la interfaz tras una primera visita online. No hay caché de ejecución de la API: se excluyen `/api/`, `/uploads/` y `/socket.io/` del fallback; no se cachean tokens, respuestas privadas ni imágenes subidas. Sin conexión se muestra una advertencia y se deshabilitan o gestionan los errores de operaciones remotas.

La interfaz incluye tema claro y oscuro, menú móvil, etiquetas, foco visible, mensajes accesibles y confirmación de borrado con diálogo nativo. Se verificaron 320 y 375 píxeles sin desbordamiento horizontal.

Para probar instalación y offline:

```powershell
npm run build
npm run preview
```

Mantener la API activa en 3000 y abrir [http://127.0.0.1:4173](http://127.0.0.1:4173). Esperar el service worker, usar la opción de instalar de Chrome/Edge y comprobar una recarga con Offline en DevTools. Revisar que Cache Storage no contenga rutas privadas. El service worker no se activa con `npm run dev`.

### 4. Calidad, pruebas y documentación

| Comando | Verificación |
| --- | --- |
| `npm test` | Vitest sin base de datos: validaciones, HTTP, autenticación, componentes, estados y concurrencia. |
| `npm run test:integration` | API, MongoDB, imágenes, filtros, estadísticas y Socket.IO. |
| `npm run test:browser` | Edge en producción: formularios, navegación, responsive y offline. Requiere compilación previa y MongoDB. |
| `npm run test:production` | Arranque en modo producción, CORS, JWT, cookies, disponibilidad, persistencia y Socket.IO. Requiere el build y MongoDB local. |
| `npm run build` | Compilación del frontend, manifest y service worker. |

Las suites de integración, navegador, producción y vistas anteriores generan una base exclusiva por ejecución en MongoDB local y un directorio temporal para imágenes. Se eliminan esos datos de prueba al finalizar. Las verificaciones anteriores se ejecutan con `node scripts/legacy-check.cjs`. Los resultados y capturas de las suites que generan archivos quedan en `.local/test-results`, excluido de Git.

La instalación del acceso directo PWA y una auditoría exhaustiva con lector de pantalla quedan como comprobaciones manuales; no se presentan como verificadas.

## Estructura y datos

- `frontend/`: vistas, componentes, servicios, estado y pruebas de Vue.
- `backend/`: API, modelos, autenticación, imágenes y vistas anteriores compatibles.
- `scripts/`: configuración, arranque de MongoDB y verificaciones reproducibles.
- `.local/`: datos locales y resultados temporales; no se publica en Git.

Conservar `backend/uploads` y `.local/mongodb` para preservar imágenes y datos de desarrollo.

## Configuración de producción

En desarrollo, Vite utiliza su proxy para `/api`, `/uploads` y `/socket.io`. En producción, Netlify sirve la SPA y el navegador abre las tres conexiones con el origen HTTPS de Railway. Express conecta con Atlas. Express también sirve las vistas anteriores y puede servir el build local de la SPA.

| Variable | Ubicación | Finalidad y ejemplo |
| --- | --- | --- |
| `NODE_ENV` | Railway | `production` activa escucha externa, cookies seguras y logs HTTP. En local se usa `development`. |
| `PORT` | Railway | Obligatoria en producción. Usar el puerto que asigna Railway. Localmente el valor predeterminado es `3000`. |
| `MONGODB_URI` | Railway, secreta | Obligatoria en producción. Usar la cadena de Atlas con TLS y base `inventario`. |
| `JWT_SECRET` | Railway, secreta | Obligatoria. Generar un valor aleatorio propio de al menos 32 caracteres. |
| `SESSION_SECRET` | Railway, secreta | Obligatoria. Generar otro valor aleatorio de al menos 32 caracteres. |
| `CORS_ORIGINS` | Railway | Orígenes HTTPS exactos separados por comas. Para dominios separados se requiere el de Netlify, por ejemplo `https://frontend.example.test`. |
| `UPLOAD_DIR` | Railway | Ruta absoluta obligatoria en producción. Ejemplo `/data/uploads` con el volumen montado en `/data`. En local se usa `backend/uploads` por defecto. |
| `PUBLIC_REGISTRATION` | Railway | Opcional. `false` por defecto en producción. `true` por defecto en desarrollo. Habilita o deshabilita la creación de cuentas públicas en ambas interfaces. |
| `VITE_API_URL` | Netlify, pública | Origen HTTPS de Railway, por ejemplo `https://backend.example.test`. Acepta `/api` al final. Dejar vacía para la configuración local de mismo origen. |

El backend en modo producción toma valores del entorno del proceso. Las plantillas `.env.example` son referencias locales. Configurar los secretos únicamente en el servidor. El build de Vite incorpora las variables `VITE_*` en archivos públicos.

### Railway, Netlify y Atlas

1. **Railway.** Usar la raíz del repositorio y Node 24. Instalar con el lockfile raíz (`npm ci`). En los ajustes del servicio, configurar `npm start` como comando de inicio y `/api/health` como ruta de verificación, con un plazo inicial de 30 segundos. El backend escucha en `0.0.0.0` y espera un proxy de un salto para HTTPS y la IP del cliente. Cargar las variables de servidor y configurar el volumen antes de subir imágenes. Railway ha retirado la opción de usar `railway.toml` en servicios nuevos. [Comando de inicio](https://docs.railway.com/deployments/start-command) · [Health checks](https://docs.railway.com/deployments/healthchecks) · [Estado de Config as Code](https://docs.railway.com/config-as-code)
2. **Netlify.** Usar la raíz del repositorio, `npm run build` y `frontend/dist`. `netlify.toml` configura Node 24 y la reescritura para rutas de Vue Router. Configurar `VITE_API_URL` antes del build y agregar el origen del frontend a `CORS_ORIGINS` en Railway.
3. **Atlas.** Aprovisionar la base `inventario`, crear un usuario de aplicación con `readWrite` limitado a ella y definir el acceso de red según la salida de Railway. Verificar la conectividad por TLS y elegir un método de copia compatible con el plan. Probar la restauración en un entorno aislado.
4. **Imágenes.** Un volumen montado permite mantener el contrato actual de archivos y conservar imágenes al reemplazar el proceso. El almacenamiento de objetos es una opción posterior si se requiere operar con varias réplicas. Las imágenes locales se pueden migrar por separado con autorización, conservando sus nombres y referencias en MongoDB.

### Seguridad y verificaciones pendientes

- Los límites de autenticación son por IP y proceso. Las sesiones de las vistas anteriores también residen en memoria y terminan al reiniciar el backend. La configuración prevista usa una réplica. Para varias réplicas se necesitan sesiones y límites compartidos.
- El JWT dura una hora y se guarda en `sessionStorage`. Las imágenes se sirven por URL y el catálogo se comparte entre cuentas. Usar datos de demostración apropiados para la publicación.
- `npm audit --omit=dev` confirmó el aviso moderado [GHSA-7f5c-rpf4-86p8](https://github.com/advisories/GHSA-7f5c-rpf4-86p8) para `hbs` 4.4.0. Las vistas se renderizan con datos y opciones del motor controlados por la aplicación. El aviso sigue abierto y queda pendiente evaluar un reemplazo y su compatibilidad.
- El despliegue, las métricas públicas, la instalación manual de la PWA, el respaldo real de Atlas y el rollback de los proveedores se verifican en etapas posteriores.
