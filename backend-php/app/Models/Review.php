<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Review extends Model
{
    protected $fillable = [
        'user_id',
        'product_id',
        'order_id',
        'rating',
        'comment',
        'is_approved',
    ];

    protected $casts = [
        'rating'      => 'integer',
        'is_approved' => 'boolean',
    ];

    // -------------------------------------------------------
    // Relaciones
    // -------------------------------------------------------

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    // -------------------------------------------------------
    // Helpers
    // -------------------------------------------------------

    /** Las que ya se pueden ver en la tienda. */
    public function scopeApproved(Builder $query): void
    {
        $query->where('is_approved', true);
    }

    // -------------------------------------------------------
    // Boot: cada vez que una reseña se crea, cambia, se aprueba
    //       o se borra, el promedio del producto se recalcula
    // -------------------------------------------------------
    protected static function booted(): void
    {
        static::saved(fn (Review $review) => $review->product->recalculateRating());
        static::deleted(fn (Review $review) => $review->product->recalculateRating());
    }
}
