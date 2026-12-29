<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Avisa a n8n lo que pasa en la tienda. Es opcional: sin N8N_WEBHOOK_URL y N8N_WEBHOOK_SECRET no envía nada,
 * y si n8n falla la tienda sigue igual.
 */
class AutomatizacionService
{
    /** Avisa que un pedido quedó pagado. No envía datos personales: solo el número, el monto y los productos. */
    public function pedidoPagado(Order $order): void
    {
        $order->loadMissing('items');

        $this->enviar('pedido.pagado', [
            'pedido' => $order->order_number,
            'total' => (int) $order->total,
            'moneda' => strtoupper((string) $order->currency),
            'pagado_en' => $order->paid_at?->toIso8601String(),
            'productos' => $order->items->map(fn ($item) => [
                'nombre' => $item->product_name,
                'cantidad' => (int) $item->quantity,
            ])->all(),
        ]);
    }

    private function enviar(string $evento, array $datos): void
    {
        $url = config('services.n8n.webhook_url');
        $secreto = config('services.n8n.webhook_secret');

        if (! is_string($url) || $url === '' || ! is_string($secreto) || $secreto === '') {
            return;
        }

        try {
            // La firma cubre la hora y el cuerpo exacto: n8n puede descartar mensajes falsos o repetidos más tarde.
            $cuerpo = json_encode(['id' => (string) Str::uuid(), 'evento' => $evento, 'datos' => $datos], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
            $hora = (string) now()->timestamp;

            Http::timeout((int) config('services.n8n.timeout', 3))
                ->withHeaders([
                    'X-Istore-Hora' => $hora,
                    'X-Istore-Firma' => hash_hmac('sha256', $hora.'.'.$cuerpo, $secreto),
                ])
                ->withBody($cuerpo, 'application/json')
                ->post($url)
                ->throw();
        } catch (Throwable $exception) {
            // La dirección puede funcionar como clave, así que no se registra.
            Log::warning('Automation event was not delivered.', [
                'event' => $evento,
                'exception_class' => $exception::class,
            ]);
        }
    }
}
