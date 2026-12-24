<?php

namespace App\Http\Middleware;

use App\Services\OrderService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cancela los pedidos que no se pagaron y devuelve su stock. El servidor gratis no tiene tareas programadas, así que
 * se revisa cuando alguien visita el catálogo: después de responder y como mucho cada cinco minutos.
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
