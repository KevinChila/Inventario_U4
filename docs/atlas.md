# Operación de Atlas para Inventario U4

El destino previsto es el clúster M0 de São Paulo. Usar la base `inventario`, el usuario de aplicación con `readWrite` en esa base, TLS con validación de certificados y una lista de acceso limitada a la IP o red de salida autorizada. Mantener la conexión de Atlas en una configuración privada fuera del repositorio. La aplicación local conserva su configuración habitual.

## Copia y migración

Instalar MongoDB Database Tools para Windows x64 desde el instalador oficial firmado. Definir `DBTOOLS_BIN` con la ruta que contiene `mongodump.exe` y `mongorestore.exe`. Ejecutar los comandos desde la raíz de la copia de Unidad 4 o usar la ruta al script:

| Comando | Variables necesarias | Resultado |
| --- | --- | --- |
| `node scripts/atlas-products.cjs backup-local` | `LOCAL_MONGO_URI`, `SOURCE_UPLOAD_DIR`, `DBTOOLS_BIN` | Archivo comprimido de `productos`, copia independiente de imágenes y manifiesto SHA-256 en AppData. |
| `node scripts/atlas-products.cjs restore-local` | Las anteriores y `LOCAL_BACKUP_DIR` | Restaura la copia de origen en una base temporal, compara documentos e índices y elimina únicamente esa base. |
| `node --env-file=RUTA_PRIVADA scripts/atlas-products.cjs check-atlas` | `LOCAL_MONGO_URI`, `SOURCE_UPLOAD_DIR`, `ATLAS_EXPECTED_HOST`; la configuración privada aporta `MONGODB_URI`. | Comprueba TLS, autenticación, el rol esperado y que la lectura y escritura queden restringidas a `inventario`. |
| `node --env-file=RUTA_PRIVADA scripts/atlas-products.cjs migrate` | Las anteriores y `LOCAL_BACKUP_DIR` | Valida el respaldo y copia únicamente productos con sus identificadores y referencias. Repetir la operación conserva los documentos idénticos. Si hay diferencias en destino, la operación se detiene. |
| `node --env-file=RUTA_PRIVADA scripts/atlas-products.cjs backup-atlas` | Las anteriores y `DBTOOLS_BIN`. | Respalda la base de Atlas, compara su estado antes y después y verifica la restauración en una base local temporal. |

`LOCAL_MONGO_URI` debe apuntar a la instancia de origen tras verificar el nombre de la base. `SOURCE_UPLOAD_DIR` debe contener solo archivos accesibles para la aplicación. `LOCAL_BACKUP_DIR` es la carpeta que contiene el manifiesto de la copia de origen. La comprobación de privacidad por formato y campos es auxiliar. Revisar el catálogo antes de autorizar su copia.

El script de respaldo de Atlas pasa la conexión a `mongodump` mediante un archivo de configuración temporal que se elimina al terminar. El archivo lógico puede contener hashes de usuarios de Atlas. Guardarlo con acceso restringido y conservar las evidencias académicas por separado. Hacer el respaldo durante una ventana sin escrituras. La comparación antes y después ayuda a detectar cambios visibles entre lecturas, pero el respaldo lógico no garantiza un punto consistente entre colecciones mientras hay escrituras concurrentes.

## Prueba de la aplicación

Compilar primero el frontend con `npm run build` para usar el mismo origen local. El script `scripts/atlas-app-check.cjs` requiere `MONGODB_URI` desde el archivo privado, `ATLAS_EXPECTED_HOST`, `LOCAL_BACKUP_DIR` y `DEMO_PASSWORD` inyectada temporalmente desde el almacén local de credenciales. El script crea la cuenta de demostración con bcrypt, mantiene deshabilitado el registro público y usa una copia temporal de las imágenes. Verifica la interfaz en Edge y elimina del catálogo únicamente su producto temporal. Las capturas se guardan en AppData, fuera del repositorio.

## Resultados verificados

La auditoría local encontró tres documentos de ejemplo en `inventario.productos`, tres imágenes válidas y cero referencias rotas o duplicados de contenido. El respaldo previo se restauró en una base local temporal y coincidieron documentos, índice e imágenes. En Atlas se autenticó el usuario con TLS y se comprobó el rechazo de lectura y escritura fuera de `inventario`. La migración insertó tres productos. Una segunda ejecución reconoció los tres documentos idénticos y no añadió duplicados. La comparación con la base de origen no mostró diferencias.

Edge verificó el acceso con la cuenta independiente, el cierre de sesión, el dashboard, el catálogo y las imágenes. El backend respondió HTTP 200 en el health check y HTTP 401 en la ruta privada sin sesión. El producto temporal se creó, se editó, siguió disponible tras reiniciar y se eliminó. Socket.IO recibió el evento y volvió a conectarse. El ensayo de arranque con la base inaccesible devolvió un error saneado.

El respaldo comprimido de Atlas contiene tres productos y una cuenta de demostración. Se restauró en una base local nueva y se compararon los documentos, los índices y las tres imágenes por SHA-256. Se eliminó únicamente la base de restauración. La copia original de MongoDB local permaneció intacta. Las carpetas privadas de respaldo y evidencias están en AppData.

## Imágenes y preparación de Railway

Conservar el manifiesto y la carpeta de imágenes junto al respaldo de datos. Después de montar almacenamiento persistente en Railway, copiar solo los nombres del manifiesto al directorio configurado en `UPLOAD_DIR`, comprobar SHA-256 y verificar las rutas `/uploads/`. El repositorio público solo contiene los recursos estáticos de la interfaz.

Usar la raíz del repositorio, Node 24, `npm ci`, `npm start` y `/api/health`. Inyectar la URI de Atlas y los secretos nuevos en Railway. Configurar `NODE_ENV=production`, `CORS_ORIGINS` y `UPLOAD_DIR`. Mantener el registro público deshabilitado salvo que la demostración lo requiera. Comprobar las opciones de red y almacenamiento del plan antes del despliegue.
