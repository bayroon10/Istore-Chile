# iStore Chile

Tienda online de prueba que hice como proyecto personal. Vende tecnología, pero nada es de verdad: puedes comprar sin gastar plata.

**Pruébala en https://istore-chile.vercel.app**

[![Portada de iStore Chile: una micro amarilla con las categorías pegadas en el parabrisas](frontend-react/public/compartir.jpg)](https://istore-chile.vercel.app)

## Qué puedes hacer

- Buscar, filtrar y comparar 48 productos.
- Hablar con Santi, el asistente. Recomienda productos, los compara, arma un setup según tu presupuesto y te dice en qué va tu pedido.
- Comprar con la tarjeta de prueba `4242 4242 4242 4242`, sin crear una cuenta, y mirar cómo el pedido avanza solo hasta que llega, en cinco minutos. Si te arrepientes antes de que lo preparen, lo cancelas y el pago vuelve a la tarjeta.
- Opinar de lo que compraste.
- Abrir la tienda sin internet después de la primera visita, o instalarla en el celular.
- Entrar al [panel de prueba](https://istore-chile.vercel.app/panel) sin cuenta. Puedes despachar pedidos, cambiar el stock, aprobar opiniones y ver qué le preguntan a Santi. Los datos son inventados y vuelven a empezar al recargar la página.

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
- **Pagar dos veces.** Cada compra lleva una clave única (`Idempotency-Key`). Si se corta internet y se intenta de nuevo, se usa el mismo pedido y el mismo cobro.
- **Dos compras a la vez, y una fallaba.** Las dos sacaban el mismo número de pedido. De doce al mismo tiempo pasaban una o dos; ahora pasan las doce.
- **A una IA la pueden convencer.** Por eso Santi no decide nada: los permisos están en el servidor, y hay pruebas donde la IA le obedece a quien ataca.
- **Valores verdadero/falso que se guardaban mal.** Fue una opción de PHP con PostgreSQL. [Aquí está lo que pasó](docs/incidents/2026-08-10-pdo-emulate-prepares-pgbouncer.md).

En el [caso de estudio](docs/caso-de-estudio.md) está cada decisión, por qué la tomé y qué tiene de malo.

## Cómo correrla en tu computador

Necesitas PHP 8.3 (con las extensiones `pdo_pgsql` y `pdo_sqlite`), Composer y Node 22. Usa dos terminales.

**Servidor**

```bash
cd backend-php
composer install
cp .env.example .env
```

Para no instalar PostgreSQL, cambia `DB_CONNECTION` a `sqlite` en el archivo `.env` y borra la línea `DB_DATABASE`. Al crear las tablas te va a preguntar si crea el archivo de la base: responde que sí. Después:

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

Son 398 del servidor y 260 de la tienda. También revisan que cada pantalla sirva con lector de pantalla y en un celular chico. GitHub Actions las corre en cada pull request.

Santi tiene la suya: `npm run santi` le hace 267 preguntas y revisa que acierte y que no invente precios. En un examen aparte, con 66 que no usé para corregirlo, responde bien 53 sin la IA. Las [13 malas](https://istore-chile.vercel.app/proyecto#prueba) también se pueden ver.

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
