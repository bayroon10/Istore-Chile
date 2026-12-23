<?php

namespace App\Http\Middleware;

use App\Services\OrderService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * Devuelve a la tienda lo que quedó en pedidos sin pagar. Lo empujan las visitas al catálogo, porque el servidor
 * no tiene tareas programadas: corre después de responder y como mucho una vez cada cinco minutos.
 */
class ReleaseUnpaidOrders
{
    public function __construct(private OrderService $orders)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(): void
    {
        if (Cache::add('orders:release-unpaid', true, now()->addMinutes(5))) {
            $this->orders->expireUnpaidOrders();
        }
    }
}
