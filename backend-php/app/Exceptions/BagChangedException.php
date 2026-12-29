<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;

/** La bolsa no se puede pagar como está. Con el código, la tienda sabe que tiene que mostrarla para arreglarla. */
class BagChangedException extends UserFacingException
{
    public function render(): JsonResponse
    {
        return response()->json(['error' => $this->getMessage(), 'code' => 'BAG_CHANGED'], 409);
    }
}
