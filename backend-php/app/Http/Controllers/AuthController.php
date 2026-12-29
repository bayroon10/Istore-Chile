<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\OpensAccount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** La entrada al panel de administración. */
class AuthController extends Controller
{
    use OpensAccount;

    /** POST /api/login */
    public function login(Request $request): JsonResponse
    {
        $datos = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = $this->accountOf($datos['email'], $datos['password']);

        if ($user === null) {
            return response()->json(['error' => 'Correo o contraseña incorrectos'], 401);
        }

        return response()->json([
            'mensaje' => 'Bienvenido al panel',
            'usuario' => $user->name,
            'role' => $user->role,
            ...$this->openAccount($user, $request),
        ]);
    }
}
