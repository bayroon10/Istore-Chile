<?php

namespace App\Http\Controllers\Concerns;

use App\Models\User;
use App\Services\CartService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Throwable;

/** Lo que comparten las formas de entrar a una cuenta: registrarse, entrar como cliente y entrar al panel. */
trait OpensAccount
{
    /**
     * La cuenta de ese correo y esa contraseña, o null. Demora parecido si el correo no existe.
     * La contraseña va marcada para que no aparezca en el registro si algo falla.
     */
    private function accountOf(string $email, #[\SensitiveParameter] string $password): ?User
    {
        $guard = Auth::guard('web');
        $matches = $guard->validate(['email' => fn ($query) => $query->withEmail($email), 'password' => $password]);

        return $matches ? $guard->getLastAttempted() : null;
    }

    /**
     * Abre la cuenta y le pasa la bolsa que la persona armó antes de entrar.
     *
     * A la tienda le basta la cookie de sesión, que el código de la página no puede leer. Solo quien usa la API desde
     * otro programa, sin cookies, recibe un token.
     *
     * @return array{token?: string}
     */
    private function openAccount(User $user, Request $request): array
    {
        $fromTheStore = EnsureFrontendRequestsAreStateful::fromFrontend($request);

        if ($fromTheStore) {
            Auth::guard('web')->login($user);
        }

        $visit = (string) $request->header('X-Session-Id');

        if (Str::isUuid($visit)) {
            try {
                app(CartService::class)->syncGuestCartToUser($user, $visit);
            } catch (Throwable $exception) {
                // Un problema con la bolsa no puede impedir que alguien entre a su cuenta.
                Log::error('No se pudo juntar la bolsa al entrar.', ['user_id' => $user->id, 'exception_class' => $exception::class]);
            }
        }

        return $fromTheStore ? [] : ['token' => $user->createToken('api')->plainTextToken];
    }
}
