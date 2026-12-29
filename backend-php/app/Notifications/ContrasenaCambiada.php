<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Avisa que la contraseña cambió, por si no fue la dueña de la cuenta. */
class ContrasenaCambiada extends Notification
{
    /** @return list<string> */
    public function via(): array
    {
        return ['mail'];
    }

    public function toMail(User $user): MailMessage
    {
        return (new MailMessage)
            ->subject('Tu contraseña de iStore Chile cambió')
            ->view(['correos.cuenta', 'correos.cuenta-texto'], [
                'foto' => 'santi-atento.jpg',
                'titulo' => 'Contraseña cambiada',
                'texto' => $user->saludo().' Tu cuenta ya tiene una contraseña nueva, y cerramos la sesión en tus otros equipos.',
                'boton' => 'No fui yo',
                'enlace' => config('app.frontend_url').'/recuperar',
                'nota' => 'Si fuiste tú, no tienes que hacer nada más.',
            ]);
    }
}
