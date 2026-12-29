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
use App\Http\Middleware\UseSessionIfPresent;

// Un id son solo números. Con cualquier otra cosa la ruta no existe (404), en vez de llegar a la base y caerse (500).
Route::patterns(array_fill_keys(['id', 'productId', 'imageId', 'category'], '[0-9]{1,18}'));

// El tercer valor de throttle separa los contadores: sin él, ver el catálogo gastaría los intentos de inicio de sesión.
// «acceso» y «chat» tienen dos topes a la vez y están en AppServiceProvider.

// Rutas públicas, sin sesión
Route::get('/products', [ProductController::class, 'index'])->middleware(['throttle:60,1,productos', ReleaseUnpaidOrders::class]);
Route::get('/products/{idOrSlug}', [ProductController::class, 'show'])->middleware('throttle:120,1,producto');
Route::get('/products/{idOrSlug}/reviews', [ReviewController::class, 'index'])->middleware('throttle:60,1,opiniones');
Route::get('/categories', [CategoryController::class, 'index'])->middleware('throttle:60,1,categorias');
Route::post('/webhooks/stripe', [WebhookController::class, 'handle'])->middleware('throttle:60,1,webhooks');

// Con o sin cuenta. La bolsa de quien no ha entrado se reconoce por el encabezado X-Session-Id.
Route::middleware(UseSessionIfPresent::class)->group(function () {
    Route::prefix('cart')->middleware('throttle:60,1,bolsa')->group(function () {
        Route::get('/', [CartController::class, 'show']);
        Route::post('/items', [CartController::class, 'addItem']);
        Route::put('/items/{productId}', [CartController::class, 'updateItem']);
        Route::delete('/items/{productId}', [CartController::class, 'removeItem']);
        Route::delete('/', [CartController::class, 'clear']);
    });

    Route::post('/chatbot', [ChatbotController::class, 'chat'])->middleware('throttle:chat');
    Route::post('/chatbot/stream', [ChatbotController::class, 'stream'])->middleware('throttle:chat');
});

// Rutas con sesión (Sanctum)
Route::middleware(\Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful::class)->group(function () {

    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:acceso');
    Route::post('/cliente/registro', [ClienteAuthController::class, 'registro'])->middleware('throttle:5,1,registro');
    Route::post('/cliente/visita', [ClienteAuthController::class, 'visita'])->middleware('throttle:5,1,registro');
    Route::post('/cliente/login', [ClienteAuthController::class, 'login'])->middleware('throttle:acceso');

    Route::post('/cliente/recuperar', [ContrasenaController::class, 'pedirEnlace'])->middleware('throttle:5,1,recuperar');
    Route::post('/cliente/restablecer', [ContrasenaController::class, 'restablecer'])->middleware('throttle:5,1,restablecer');

    // RUTAS AUTENTICADAS (Cualquier usuario con token/cookie)
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/cliente/perfil', [ClienteAuthController::class, 'perfil']);
        Route::put('/cliente/visita', [ClienteAuthController::class, 'guardarVisita'])->middleware('throttle:5,1,registro');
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
        Route::put('/categories/{category}', [CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

        // Dashboard y Estadísticas
        Route::get('/estadisticas', [DashboardController::class, 'index']);
        Route::get('/admin/stats/sales-trend', [DashboardController::class, 'salesTrend']);
        Route::get('/admin/stats/santi', [DashboardController::class, 'santiTopics']);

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



