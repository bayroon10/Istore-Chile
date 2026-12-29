<?php

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->append(\App\Http\Middleware\AddSecurityHeaders::class);
        // Entre el visitante y este servidor hay varios proxies (Vercel, Render), y cada uno agrega su dirección a la lista.
        // Confiando en todos, la del visitante es la primera. Con «*» salía la del último: todos parecían la misma persona.
        $middleware->trustProxies(at: ['0.0.0.0/0', '::/0']);

        // Registramos el alias 'admin' para usar en rutas protegidas
        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureUserIsAdmin::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->reportable(function (\Throwable $e) {
            // El mensaje de una consulta que falla trae sus valores, y ahí puede ir un correo o una dirección: va sin ellos.
            $message = fn (?\Throwable $e) => match (true) {
                $e instanceof QueryException => strtok($e->getPrevious()->getMessage(), "\n").' en '.$e->getSql(),
                $e instanceof \PDOException => strtok($e->getMessage(), "\n"),
                default => $e?->getMessage(),
            };

            // Por stderr, que es lo que muestra Render.
            \Illuminate\Support\Facades\Log::channel('stderr')->error('[UNCAUGHT-EXCEPTION] '.$message($e), [
                'exception_class'   => $e::class,
                'previous_class'    => $e->getPrevious() ? $e->getPrevious()::class : null,
                'previous_message'  => $message($e->getPrevious()),
                'file'              => basename($e->getFile()),
                'line'              => $e->getLine(),
                'trace'             => array_slice(explode("\n", $e->getTraceAsString()), 0, 8),
            ]);

            // Laravel anotaría la consulta otra vez, con los valores.
            return ! $e instanceof QueryException;
        });

        // Si hay error de autenticación en la API, manda un JSON 401
        $exceptions->renderable(function (\Illuminate\Auth\AuthenticationException $e, $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'No estás autenticado.'
                ], 401);
            }
        });
    })->create();