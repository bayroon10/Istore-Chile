<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use SensitiveParameter;

/** El enlace para elegir otra contraseña. */
class RecuperarContrasena extends Notification
{
    public function __construct(#[SensitiveParameter] private string $token) {}

    /** @return list<string> */
    public function via(): array
    {
        return ['mail'];
    }

    public function toMail(User $user): MailMessage
    {
        // Los datos van después del #, la parte de una dirección que el navegador no le manda a ningún servidor.
        $enlace = config('app.frontend_url').'/recuperar#'.http_build_query(['codigo' => $this->token, 'correo' => $user->email]);

        return (new MailMessage)
            ->subject('Elige otra contraseña para iStore Chile')
            ->view(['correos.cuenta', 'correos.cuenta-texto'], [
                'foto' => 'santi-piensa.jpg',
                'titulo' => '¿Se te olvidó?',
                'texto' => $user->saludo().' Con este botón eliges otra contraseña para tu cuenta. Sirve una sola vez y dura '.config('auth.passwords.users.expire').' minutos.',
                'boton' => 'Elegir otra contraseña',
                'enlace' => $enlace,
                'nota' => 'Si no lo pediste tú, no hagas nada: tu contraseña sigue igual.',
            ]);
    }
}
