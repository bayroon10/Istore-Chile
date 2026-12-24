<?php

namespace App\Services;

/** Los correos salen por Brevo cuando hay una clave configurada. */
class CorreoService
{
    /**
     * Si un correo le llegaría a alguien. En desarrollo quedan en el registro para poder mirarlos. En la tienda publicada
     * eso no le sirve a nadie, y dejaría escritos ahí el nombre y las compras de las personas.
     */
    public static function disponible(): bool
    {
        return ! app()->isProduction() || ! in_array(config('mail.default'), ['log', 'array'], true);
    }
}
