<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                => $this->id,
            'order_number'      => $this->order_number,
            'status'            => $this->status,
            'status_label'      => $this->status_label,    // accessor: "Pagado", "Enviado", etc.

            // Envío
            'shipping' => [
                'name'   => $this->shipping_name,
                'phone'  => $this->shipping_phone,
                'street' => $this->shipping_street,
                'city'   => $this->shipping_city,
                'region' => $this->shipping_region,
                'method' => $this->shipping_method,
            ],

            // Montos
            'subtotal'      => $this->subtotal,
            'shipping_cost' => $this->shipping_cost,
            'discount'      => $this->discount,
            'total'         => $this->total,

            // Pago
            'payment_method'    => $this->payment_method,
            'pay_until'         => $this->payUntil()?->toISOString(),
            'refundable'        => $this->isRefundable(),
            'stripe_payment_id' => $this->when($request->user()?->isAdmin(), $this->stripe_payment_id),

            // Items
            'items'       => OrderItemResource::collection($this->whenLoaded('items')),
            'items_count' => $this->whenLoaded('items', fn () => $this->items->count()),

            // Cliente (solo visible para admin)
            'customer' => $this->when($request->user()?->isAdmin() && $this->relationLoaded('user'), fn () => [
                'id'    => $this->user?->id,
                'name'  => $this->user?->name,
                'email' => $this->user?->email,
            ]),

            // Solo en los pedidos propios ya pagados: a qué correo se puede mandar el detalle, o null si a ninguno.
            'receipt_email' => $this->when($this->isPaid() && $request->user()?->id === $this->user_id, fn () => $request->user()->routeNotificationForMail()),

            // Notas
            'notes' => $this->notes,

            // Timestamps
            'paid_at'       => $this->paid_at?->toISOString(),
            'processing_at' => $this->processing_at?->toISOString(),
            'shipped_at'    => $this->shipped_at?->toISOString(),
            'delivered_at'  => $this->delivered_at?->toISOString(),
            'refunded_at'   => $this->refunded_at?->toISOString(),
            'created_at'    => $this->created_at->toISOString(),
        ];
    }
}
