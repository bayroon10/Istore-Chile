<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                 => $this->id,
            'product_id'         => $this->product_id,
            'product_name'       => $this->product_name,
            'product_price'      => $this->product_price,
            'product_image'      => $this->product_image,
            'quantity'           => $this->quantity,
            'subtotal'           => $this->subtotal,
            'fulfillment_status' => $this->fulfillment_status,

            // Solo en los pedidos propios: la página del producto, si sigue en la tienda, y la nota que se le puso.
            'product_slug' => $this->whenLoaded('product', fn () => $this->product->is_active ? $this->product->slug : null),
            'my_rating'    => $this->whenLoaded('product', fn () => $this->product->reviews->first()?->rating),
        ];
    }
}
