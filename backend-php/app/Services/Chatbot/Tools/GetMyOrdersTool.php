<?php

namespace App\Services\Chatbot\Tools;

use App\Models\Order;
use App\Models\OrderItem;
use App\Services\Chatbot\ToolContext;
use App\Services\Chatbot\ToolContract;
use App\Services\Chatbot\ToolResult;
use App\Services\SimulatedDelivery;
use Carbon\CarbonInterface;

/**
 * En qué van los pedidos de quien conversa.
 *
 * El modelo no puede decir de quién los quiere: no recibe datos y siempre trae los de la sesión. Tampoco entrega el
 * nombre, la dirección ni el teléfono, porque no hacen falta para responder y lo que sale de aquí viaja a la IA.
 */
final class GetMyOrdersTool implements ToolContract
{
    private const LATEST = 3;

    public function name(): string
    {
        return 'get_my_orders';
    }

    /** @return array<string, mixed> Sin `parameters`: Gemini rechaza una función que declara un objeto vacío. */
    public function declaration(): array
    {
        return [
            'name' => $this->name(),
            'description' => 'Trae los últimos pedidos de la persona que conversa: qué lleva cada uno, en qué etapa va y desde cuándo. No recibe datos.',
        ];
    }

    /** @return array<string, mixed> */
    public function responseSchema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'orders' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'order_number' => ['type' => 'string'],
                            'ordered_on' => ['type' => 'string'],
                            'stage' => ['type' => 'string'],
                            'stage_since' => ['type' => ['string', 'null']],
                            'pay_before' => ['type' => ['string', 'null']],
                            'refunded_on' => ['type' => ['string', 'null']],
                            'shipping' => ['type' => 'string'],
                            'total_clp' => ['type' => 'integer'],
                            'items' => ['type' => 'array', 'items' => ['type' => 'string']],
                        ],
                    ],
                ],
            ],
        ];
    }

    /** @return array<string, string|array> */
    public function rules(): array
    {
        return [];
    }

    public function requiresAuth(): bool
    {
        return true;
    }

    /** @param array<string, mixed> $args */
    public function handle(array $args, ToolContext $ctx): ToolResult
    {
        SimulatedDelivery::catchUp($ctx->user);
        $orders = $ctx->user->orders()->notDraft()->with('items')->latest('id')->limit(self::LATEST)->get();

        return ToolResult::ok([
            'orders' => $orders->map(fn (Order $order): array => [
                'order_number' => $order->order_number,
                'ordered_on' => $this->inWords($order->created_at),
                'stage' => $order->status_label,
                'stage_since' => $this->inWords($order->stageDate()),
                'pay_before' => $this->inWords($order->payUntil()),
                'refunded_on' => $this->inWords($order->refunded_at),
                'shipping' => $order->shipping_method === 'Retiro' ? 'Retiro en la tienda' : $order->shipping_method,
                'total_clp' => (int) $order->total,
                'items' => $order->items->map(fn (OrderItem $item): string => "{$item->quantity} × {$item->product_name}")->all(),
            ])->all(),
        ]);
    }

    /** «jueves 24 de diciembre, 14:30», en la hora de Chile: el modelo se equivoca al convertirla. */
    private function inWords(?CarbonInterface $date): ?string
    {
        return $date?->timezone(Order::TIMEZONE)->locale('es')->isoFormat('dddd D [de] MMMM, HH:mm');
    }
}
