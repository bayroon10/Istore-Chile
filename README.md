# iStore Chile

Tienda online de prueba que hice como proyecto personal. Vende tecnología, pero nada es de verdad: puedes comprar sin gastar plata.

**Pruébala en https://istore-chile.vercel.app**

[![Portada de iStore Chile: una micro amarilla con las categorías pegadas en el parabrisas](frontend-react/public/compartir.jpg)](https://istore-chile.vercel.app)

## Qué puedes hacer

- Buscar, filtrar y comparar 48 productos.
- Hablar con Santi, el asistente. Recomienda productos, los compara y arma un setup según tu presupuesto.
- Pagar con la tarjeta de prueba `4242 4242 4242 4242` y ver el pedido en tu cuenta.
- Opinar de lo que compraste.
- Entrar al [panel de prueba](https://istore-chile.vercel.app/panel) sin cuenta. Puedes despachar pedidos, cambiar el stock y aprobar opiniones. Los datos son inventados y vuelven a empezar al recargar la página.

## Con qué está hecha

| Parte | Con qué |
|---|---|
| Tienda | React 19, Vite y Tailwind. Está en Vercel |
| Servidor | Laravel 12 y PHP 8.3, con Docker. Está en Render |
| Base de datos | PostgreSQL, en Neon |
| Pagos | Stripe, en modo de prueba |
| Asistente | Gemini. Si no responde, la tienda contesta lo básico por su cuenta |
| Fotos que se suben desde el panel | Cloudinary |
| Correos | Brevo (opcional) |
| Aviso de pedidos pagados | n8n (opcional). [Cómo funciona](automatizaciones/n8n/README.md) |

## Problemas que salieron en el camino

- **El servidor gratis se duerme.** Si nadie entra, Render lo apaga y puede tardar cerca de un minuto en volver. Mientras tanto, la tienda muestra una copia del catálogo.
- **Dos personas y una sola unidad.** Al crear el pedido, la base de datos bloquea el producto mientras descuenta el stock. Así solo una se lo lleva.
- **Pedidos que nadie paga.** El stock se guarda una hora. Después el pedido se cancela y las unidades vuelven a la tienda.
- **Pagar dos veces.** Cada compra lleva una clave única (`Idempotency-Key`). Si se corta internet y se intenta de nuevo, se usa el mismo pedido y el mismo cobro.
- **A la bolsa llegaba otro producto.** El mismo número era un producto en la copia del catálogo y otro en la base de datos. Ahora se buscan por el nombre que va en la URL.
- **Valores verdadero/falso que se guardaban mal.** Fue una opción de PHP con PostgreSQL. [Aquí está lo que pasó](docs/incidents/2026-08-10-pdo-emulate-prepares-pgbouncer.md).

## Cómo correrla en tu computador

Necesitas PHP 8.3 (con las extensiones `pdo_pgsql` y `pdo_sqlite`), Composer y Node 22. Usa dos terminales.

**Servidor**

```bash
cd backend-php
composer install
cp .env.example .env
```

Para no instalar PostgreSQL, cambia `DB_CONNECTION` a `sqlite` en el archivo `.env` y borra la línea `DB_DATABASE`. Después:

```bash
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

**Tienda**

```bash
cd frontend-react
npm install
cp .env.example .env
npm run dev
```

Queda en http://localhost:5173, con pedidos y opiniones de ejemplo. Puedes entrar como cliente con `cliente@istore.test` o al panel (`/admin/login`) con `admin@istore.test`. La clave de las dos es `password123`, y solo se crean en tu computador.

Sin las claves de Stripe y Gemini también abre, pero no se puede pagar y Santi responde solo lo básico. Las claves van en los archivos `.env`.

## Pruebas

Son 218 del servidor y 179 de la tienda. GitHub Actions las corre en cada pull request.

```bash
cd backend-php
php artisan test
```

```bash
cd frontend-react
npx playwright install chromium
npm run test:e2e
```

Las fotos de los productos son de referencia. En [créditos](https://istore-chile.vercel.app/creditos) está cómo se hicieron.
