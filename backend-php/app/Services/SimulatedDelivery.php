<?php

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Carbon\CarbonInterface;

/**
 * En una tienda de prueba nadie despacha, así que los pedidos pagados avanzan solos.
 *
 * Se calcula cuando la persona mira los suyos, porque el servidor gratis se duerme y no puede correr tareas a cierta
 * hora. Con las claves de verdad de Stripe no hace nada: ahí un pedido se mueve solo desde el panel.
 */
class SimulatedDelivery
{
    /** Minutos desde el pago en que llega a cada etapa. Antes de la primera todavía se puede cancelar. */
    private const STAGES = ['processing' => 2, 'shipped' => 3, 'delivered' => 5];

    /** Deja los pedidos de esta persona en la etapa que les toca ahora, con la hora en que llegaron a cada una. */
    public static function catchUp(User $user): void
    {
        $orders = $user->orders()->whereIn('status', ['paid', 'processing', 'shipped'])->get();

        foreach ($orders as $order) {
            $reached = array_filter(self::stagesAhead($order), fn (CarbonInterface $date): bool => ! $date->isFuture());

            if ($reached === []) {
                continue;
            }

            // Solo si sigue donde estaba: puede que justo lo hayan cancelado o movido desde el panel.
            Order::query()->whereKey($order->id)->where('status', $order->status)->update([
                'status' => array_key_last($reached),
                ...array_combine(array_map(fn (string $stage): string => "{$stage}_at", array_keys($reached)), $reached),
            ]);
        }
    }

    /** Cuándo llega a la etapa que sigue, o null si no avanza solo. */
    public static function nextStageAt(Order $order): ?CarbonInterface
    {
        return array_values(self::stagesAhead($order))[0] ?? null;
    }

    /**
     * Las etapas que le faltan, con su hora. Los pedidos de ejemplo no pasaron por el pago y se quedan donde están.
     *
     * @return array<string, CarbonInterface>
     */
    private static function stagesAhead(Order $order): array
    {
        $current = array_search($order->status, Order::PAID_STATUSES, true);

        if ($current === false || $order->paid_at === null || ! $order->tookStock() || self::storeIsReal()) {
            return [];
        }

        $ahead = array_slice(self::STAGES, $current);

        // Si lo movieron desde el panel, lo que sigue no puede quedar con una hora anterior.
        $since = $order->stageDate() ?? $order->paid_at;

        return array_map(fn (int $minutes): CarbonInterface => $order->paid_at->copy()->addMinutes($minutes)->max($since), $ahead);
    }

    private static function storeIsReal(): bool
    {
        return str_contains((string) config('services.stripe.secret'), '_live_');
    }
}
