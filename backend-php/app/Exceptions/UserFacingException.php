<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Contracts\Debug\ShouldntReport;
use Illuminate\Http\JsonResponse;

/** Error con un mensaje pensado para la persona. Se muestra tal cual y no queda en el registro. */
class UserFacingException extends Exception implements ShouldntReport
{
    public function render(): JsonResponse
    {
        return response()->json(['error' => $this->getMessage()], 409);
    }
}
