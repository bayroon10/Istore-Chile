<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Symfony\Component\HttpFoundation\Response;

/**
 * Para lo que sirve con o sin cuenta, como la bolsa y Santi. Si la persona ya tiene una sesión, la reconoce. Si no la
 * tiene no le crea una: así, quien solo mira no ocupa la base de datos.
 */
class UseSessionIfPresent
{
    public function __construct(private readonly EnsureFrontendRequestsAreStateful $stateful)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        return $request->hasCookie(config('session.cookie'))
            ? $this->stateful->handle($request, $next)
            : $next($request);
    }
}
