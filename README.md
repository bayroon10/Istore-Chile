# 🍎 iStore Chile

[![Laravel 12](https://img.shields.io/badge/Laravel-12.x-FF2D20?style=for-the-badge&logo=laravel)](https://laravel.com)
[![React 19](https://img.shields.io/badge/React-19.x-61DAFB?style=for-the-badge&logo=react)](https://react.dev)
[![Vite 7](https://img.shields.io/badge/Vite-7.x-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev)
[![Tailwind v4](https://img.shields.io/badge/Tailwind_v4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com)
[![PHP 8.3](https://img.shields.io/badge/PHP-8.3-777BB4?style=for-the-badge&logo=php)](https://www.php.net)

**iStore Chile** es un e-commerce de productos Apple hecho como proyecto personal full stack: API REST en Laravel, SPA en React, pagos con Stripe (modo prueba) y un asistente con IA.

🔗 **Demo:** https://istore-chile.vercel.app

> 📸 _Capturas: pendiente agregar en `docs/img/` (catálogo, detalle de producto, checkout y asistente)._

---

## ⚡ Funcionalidades

*   **Catálogo con paginación en el servidor:** filtros y búsqueda resueltos en el backend sobre PostgreSQL.
*   **Asistente IA (Santi):** chatbot con la API de Google Gemini que consulta stock y responde preguntas sobre productos.
*   **Checkout con Stripe:** flujo de pago completo en modo prueba, con webhooks para confirmar la orden.
*   **Imágenes en Cloudinary:** subida y almacenamiento de imágenes de productos.
*   **Panel de administración:** dashboard y reportes de órdenes.
*   **Frontend:** custom hooks como `useDebounce` para no disparar una petición por cada tecla en la búsqueda.

---

## 🏗️ Arquitectura

*   **Backend:** Laravel 12 (API stateless) + PostgreSQL (Neon.tech). Autenticación con Sanctum. Imagen Docker con PHP-FPM + Nginx.
*   **Frontend:** React 19 + Vite 7 + Tailwind CSS v4, desplegado en Vercel.
*   **Tests y CI:** PHPUnit (tests unitarios y de integración del API) ejecutados en GitHub Actions contra PostgreSQL en cada push y PR.

---

## 👤 Mi rol y qué aprendí

Proyecto hecho por mí de punta a punta: modelo de datos, API, frontend, integraciones y despliegue. Lo principal que aprendí:

*   Diseñar una API REST en Laravel separada del frontend y protegerla con Sanctum.
*   Integrar servicios externos (Stripe, Gemini, Cloudinary) y manejar sus webhooks y errores.
*   Escribir tests para el backend y correrlos en CI.
*   Depurar problemas de despliegue reales, como el documentado en [`docs/incidents/`](docs/incidents/) (PDO + PgBouncer).

---

## ⚙️ Instalación Local

### 1. Clonar el repositorio
```bash
git clone https://github.com/bayroon10/Istore-Chile.git istore-chile
cd istore-chile
```

### 2. Configuración del Backend (Laravel)
```bash
cd backend-php
composer install
# Copia el .env y configura tus credenciales (DB, Stripe, Gemini, Cloudinary)
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

### 3. Configuración del Frontend (React)
```bash
cd ../frontend-react
npm install
# Configura el VITE_API_URL en tu .env
npm run dev
```

---

## 🚀 Comandos Clave

| Acción | Comando |
| :--- | :--- |
| **Levantar Entorno Dev** | `php artisan serve` / `npm run dev` |
| **Ejecutar Tests** | `php artisan test` |
| **Optimizar Producción** | `php artisan optimize` |

---

> [!TIP]
> **iStore Chile** utiliza **Stripe** en modo de prueba para todas las transacciones financieras.
