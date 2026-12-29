<?php

namespace App\Http\Controllers;

use App\Exceptions\UserFacingException;
use App\Http\Controllers\Concerns\OpensAccount;
use App\Models\User;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\PersonalAccessToken;

/** Las cuentas de los clientes: crear una, entrar, ver los datos propios y salir. */
class ClienteAuthController extends Controller
{
    use OpensAccount;

    /** POST /api/cliente/registro */
    public function registro(Request $request): JsonResponse
    {
        // Solo entran esos datos: el rol lo pone la base de datos y siempre es el de cliente.
        $user = User::create($this->datosDeCuenta($request))->fresh();

        return response()->json(['user' => $user, ...$this->openAccount($user, $request)], 201);
    }

    /** POST /api/cliente/visita: para comprar sin dar un correo ni inventar una contraseña. */
    public function visita(Request $request): JsonResponse
    {
        $user = $request->user('sanctum');
        if ($user !== null) {
            return response()->json(['user' => $user]);
        }

        $user = User::createGuest();

        return response()->json(['user' => $user, ...$this->openAccount($user, $request)], 201);
    }

    /** PUT /api/cliente/visita: con un correo y una contraseña, la cuenta de visita pasa a ser una como las demás. */
    public function guardarVisita(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->is_guest) {
            throw new UserFacingException('Esta cuenta ya está guardada.');
        }

        $user->update($this->datosDeCuenta($request));

        return response()->json(['user' => $user]);
    }

    /** @return array{name: string, email: string, password: string} */
    private function datosDeCuenta(Request $request): array
    {
        return $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', function (string $campo, string $email, Closure $rechazar) {
                if (User::withEmail($email)->exists()) {
                    $rechazar('validation.unique')->translate();
                }
            }],
            'password' => ['required', 'string', Password::defaults()],
        ]);
    }

    /** POST /api/cliente/login */
    public function login(Request $request): JsonResponse
    {
        $datos = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = $this->accountOf($datos['email'], $datos['password']);

        if ($user === null) {
            return response()->json(['error' => 'Correo o contraseña incorrectos'], 401);
        }

        return response()->json(['user' => $user, ...$this->openAccount($user, $request)]);
    }

    /** GET /api/cliente/perfil */
    public function perfil(Request $request): JsonResponse
    {
        return response()->json(['user' => $request->user()]);
    }

    /** POST /api/logout */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();

        // Con la cookie de sesión no hay un token guardado que borrar.
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Sesión cerrada con éxito']);
    }
}
