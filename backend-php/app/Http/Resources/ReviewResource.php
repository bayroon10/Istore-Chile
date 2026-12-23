<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReviewResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rating' => $this->rating,
            'comment' => $this->comment,
            // De la persona solo se muestra el primer nombre.
            'author' => $this->user?->firstName(),
            'is_approved' => $this->is_approved,
            'created_at' => $this->created_at->toISOString(),
            'updated_at' => $this->updated_at->toISOString(),

            // Solo en el panel.
            'product' => $this->whenLoaded('product', fn () => new ProductResource($this->product)),
            'order_number' => $this->whenLoaded('order', fn () => $this->order?->order_number),
        ];
    }
}
