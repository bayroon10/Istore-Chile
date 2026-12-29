<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;

class StockChangedException extends UserFacingException
{
    public function __construct(private readonly int $stock)
    {
        $available = match ($stock) {
            0 => 'no quedan unidades',
            1 => 'hay 1 unidad',
            default => "hay {$stock} unidades",
        };

        parent::__construct("El stock cambió mientras lo editabas: ahora {$available}.");
    }

    public function render(): JsonResponse
    {
        return response()->json(['error' => $this->getMessage(), 'code' => 'STOCK_CHANGED', 'stock' => $this->stock], 409);
    }
}
