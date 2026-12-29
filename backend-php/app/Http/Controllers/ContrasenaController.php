<?php

namespace App\Http\Controllers;

use App\Exceptions\UserFacingException;
use App\Models\User;
use App\Notifications\ContrasenaCambiada;
use App\Services\CorreoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as Regla;
use Laravel\Sanctum\PersonalAccessToken;

/** Recuperar la contraseña con un enlace al correo, o cambiarla con la sesión iniciada. */
class ContrasenaController extends Controller
{
    /**
     * POST /api/cliente/recuperar
     *
     * Contesta siempre lo mismo y antes de enviar nada: ni el texto ni la demora revelan si ese correo tiene cuenta.
     */
    public function pedirEnlace(Request $request): JsonResponse
    {
        $datos = $request->validate(['email' => ['required', 'email']]);

        if (! CorreoService::disponible()) {
            throw new UserFacingException('Esta tienda de demostración todavía no envía correos. Puedes crear otra cuenta con datos inventados.');
        }

        defer(fn () => Password::sendResetLink($this->cuentaDe($datos)));

        return response()->json(['message' => 'Si ese correo tiene cuenta, el enlace va en camino.']);
    }

    /** POST /api/cliente/restablecer */
    public function restablecer(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', Regla::defaults()],
        ]);

        if (Password::reset($this->cuentaDe($datos), $this->guardar(...)) !== Password::PASSWORD_RESET) {
            throw new UserFacingException('Este enlace ya no sirve: venció o ya se usó. Pide otro.');
        }

        // Si en este equipo ya estaba abierta la cuenta, Sanctum guarda en la sesión la contraseña nueva y no la cierra.
        $request->user()?->refresh();

        return response()->json(['message' => 'Contraseña cambiada.']);
    }

    /** PUT /api/cliente/contrasena */
    public function cambiar(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'actual' => ['required', 'string'],
            'password' => ['required', 'string', Regla::defaults()],
        ]);

        if (! Hash::check($datos['actual'], $request->user()->password)) {
            throw new UserFacingException('Esa no es tu contraseña actual.');
        }

        $this->guardar($request->user(), $datos['password'], PersonalAccessToken::findToken((string) $request->bearerToken()));

        return response()->json(['message' => 'Contraseña cambiada.']);
    }

    /** Los mismos datos, para que Laravel busque la cuenta sin mirar las mayúsculas del correo. */
    private function cuentaDe(array $datos): array
    {
        return ['email' => fn ($query) => $query->withEmail($datos['email'])] + $datos;
    }

    /**
     * Guarda la contraseña y cierra las otras sesiones: borra los tokens, menos el de este equipo, y Sanctum
     * cierra las que se abrieron con la contraseña anterior.
     */
    private function guardar(User $user, #[\SensitiveParameter] string $password, ?PersonalAccessToken $deEsteEquipo = null): void
    {
        $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
        $user->tokens()->whereKeyNot($deEsteEquipo?->getKey())->delete();

        defer(fn () => $user->notify(new ContrasenaCambiada));
    }
}
