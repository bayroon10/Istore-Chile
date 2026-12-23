<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

/** Un motivo que la persona necesita saber para seguir: su mensaje se muestra tal cual. */
class UserFacingException extends Exception
{
    public function render(): JsonResponse
    {
        return response()->json(['error' => $this->getMessage()], 409);
    }
}
