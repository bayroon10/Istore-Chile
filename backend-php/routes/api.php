<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProductImageController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\WebhookController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ChatbotController;
use App\Http\Controllers\ClienteAuthController;
use App\Http\Controllers\ContrasenaController;
use App\Http\Middleware\ReleaseUnpaidOrders;



// El tercer valor de throttle separa los contadores: sin él, ver el catálogo gastaría los intentos de inicio de sesión.

// =============================================
// 🌍 RUTAS PÚBLICAS STATELESS (Sin Sesión DB / Sin Cookie Stateful)
// =============================================
Route::get('/products', [ProductController::class, 'index'])->middleware(['throttle:60,1,productos', ReleaseUnpaidOrders::class]);
Route::get('/products/{idOrSlug}', [ProductController::class, 'show']);
Route::get('/products/{idOrSlug}/reviews', [ReviewController::class, 'index'])->middleware('throttle:60,1,opiniones');
Route::get('/categories', [CategoryController::class, 'index'])->middleware('throttle:60,1,categorias');
Route::post('/webhooks/stripe', [WebhookController::class, 'handle'])->middleware('throttle:60,1,webhooks');
Route::post('/chatbot', [ChatbotController::class, 'chat'])->middleware('throttle:30,1,chat');
Route::post('/chatbot/stream', [ChatbotController::class, 'stream'])->middleware('throttle:30,1,chat');

// 🛒 CARRITO DE INVITADOS (Stateless, con X-Session-Id UUIDv4 en header)
Route::prefix('cart')->middleware('throttle:60,1,bolsa')->group(function () {
    Route::get('/', [CartController::class, 'show']);
    Route::post('/items', [CartController::class, 'addItem']);
    Route::put('/items/{productId}', [CartController::class, 'updateItem']);
    Route::delete('/items/{productId}', [CartController::class, 'removeItem']);
    Route::delete('/', [CartController::class, 'clear']);
});

// =============================================
// 🔐 RUTAS STATEFUL SPA (Sanctum Session / CSRF / Auth)
// =============================================
Route::middleware(\Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful::class)->group(function () {

    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1,acceso');
    Route::post('/cliente/registro', [ClienteAuthController::class, 'registro'])->middleware('throttle:5,1,registro');
    Route::post('/cliente/login', [ClienteAuthController::class, 'login'])->middleware('throttle:5,1,acceso');

    Route::post('/cliente/recuperar', [ContrasenaController::class, 'pedirEnlace'])->middleware('throttle:5,1,recuperar');
    Route::post('/cliente/restablecer', [ContrasenaController::class, 'restablecer'])->middleware('throttle:5,1,restablecer');

    // Sync requiere autenticación (sincroniza carrito a usuario logueado)
    Route::middleware('auth:sanctum')->post('/cart/sync', [CartController::class, 'sync']);

    // RUTAS AUTENTICADAS (Cualquier usuario con token/cookie)
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/cliente/perfil', [ClienteAuthController::class, 'perfil']);
        Route::put('/cliente/contrasena', [ContrasenaController::class, 'cambiar'])->middleware('throttle:5,1,contrasena');
        Route::post('/logout', [ClienteAuthController::class, 'logout']);

        // Órdenes del cliente
        Route::post('/orders/checkout', [OrderController::class, 'checkout'])->middleware('throttle:10,1,checkout');
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/orders/{id}', [OrderController::class, 'show']);
        Route::post('/orders/{id}/payment', [OrderController::class, 'resumePayment'])->middleware('throttle:10,1,checkout');
        Route::post('/orders/{id}/cancel', [OrderController::class, 'cancel'])->middleware('throttle:10,1,checkout');
        Route::post('/orders/{id}/receipt', [OrderController::class, 'receipt'])->middleware('throttle:10,1,detalle');

        // La opinión propia sobre un producto
        Route::get('/products/{idOrSlug}/review', [ReviewController::class, 'mine']);
        Route::put('/products/{idOrSlug}/review', [ReviewController::class, 'save'])->middleware('throttle:10,1,opinar');
        Route::delete('/products/{idOrSlug}/review', [ReviewController::class, 'destroy'])->middleware('throttle:10,1,opinar');
    });

    // RUTAS DE ADMINISTRADOR (Token/Cookie + Rol Admin)
    Route::middleware(['auth:sanctum', 'admin'])->group(function () {

        // Gestión de Inventario (CRUD de productos)
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{id}', [ProductController::class, 'update']);
        Route::delete('/products/{id}', [ProductController::class, 'destroy']);

        // Imágenes de Producto
        Route::post('/products/{id}/images', [ProductImageController::class, 'store']);
        Route::delete('/products/{id}/images/{imageId}', [ProductImageController::class, 'destroy']);

        // Gestión de Categorías
        Route::post('/categories', [CategoryController::class, 'store']);
        Route::put('/categories/{id}', [CategoryController::class, 'update']);
        Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);

        // Dashboard y Estadísticas
        Route::get('/estadisticas', [DashboardController::class, 'index']);
        Route::get('/admin/stats/warehouse', [DashboardController::class, 'warehouseStats']);
        Route::get('/admin/stats/sales-trend', [DashboardController::class, 'salesTrend']);
        Route::get('/admin/stats/critical-stock', [DashboardController::class, 'criticalStock']);

        // Gestión de Órdenes
        Route::get('/admin/orders', [OrderController::class, 'adminIndex']);
        Route::put('/admin/orders/{id}/status', [OrderController::class, 'updateStatus']);

        // Revisión de opiniones
        Route::get('/admin/reviews', [ReviewController::class, 'adminIndex']);
        Route::put('/admin/reviews/{id}', [ReviewController::class, 'adminUpdate']);
        Route::delete('/admin/reviews/{id}', [ReviewController::class, 'adminDestroy']);

        // Reportes
        Route::get('/reports/products', [ReportController::class, 'exportProducts']);
    });
});



