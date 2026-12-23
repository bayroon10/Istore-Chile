<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Contracts\Debug\ShouldntReport;
use Illuminate\Http\JsonResponse;

/** Un motivo que la persona necesita saber para seguir: su mensaje se muestra tal cual. No es una falla, así que no va al registro. */
class UserFacingException extends Exception implements ShouldntReport
{
    public function render(): JsonResponse
    {
        return response()->json(['error' => $this->getMessage()], 409);
    }
}
