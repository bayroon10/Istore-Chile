<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Order extends Model
{
    public const STATUSES = [
        'draft',
        'pending',
        'paid',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
    ];

    /** Los que ya se pagaron y siguen en pie. */
    public const PAID_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];

    /** Lo que se guardan las unidades de un pedido sin pagar. Después vuelven a la tienda. */
    public const PAYMENT_WINDOW_MINUTES = 60;

    protected $fillable = [
        'order_number',
        'user_id',
        'shipping_name',
        'shipping_phone',
        'shipping_street',
        'shipping_city',
        'shipping_region',
        'shipping_method',
        'status',
        'draft_request_id',
        'draft_expires_at',
        'subtotal',
        'shipping_cost',
        'discount',
        'total',
        'payment_method',
        'stripe_payment_id',
        'checkout_idempotency_key',
        'currency',
        'notes',
        'paid_at',
        'shipped_at',
        'delivered_at',
    ];

    protected $casts = [
        'paid_at'           => 'datetime',
        'shipped_at'        => 'datetime',
        'delivered_at'      => 'datetime',
        'draft_expires_at'  => 'datetime',
    ];

    // -------------------------------------------------------
    // Auto-genera el order_number al crear
    // Formato: IST-20260330-0001
    // -------------------------------------------------------
    protected static function booted(): void
    {
        static::creating(function (Order $order) {
            if (empty($order->order_number)) {
                $date  = now()->format('Ymd');
                $count = static::whereDate('created_at', today())->count() + 1;
                $order->order_number = 'IST-' . $date . '-' . str_pad($count, 4, '0', STR_PAD_LEFT);
            }
        });
    }

    // -------------------------------------------------------
    // Relaciones
    // -------------------------------------------------------

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    // -------------------------------------------------------
    // Helpers
    // -------------------------------------------------------

    public function isPaid(): bool
    {
        return in_array($this->status, self::PAID_STATUSES, true);
    }

    public function isDraft(): bool
    {
        return $this->status === 'draft';
    }

    public function isDraftExpired(): bool
    {
        return $this->isDraft() && $this->draft_expires_at?->isPast() === true;
    }

    public function scopeNotDraft($query)
    {
        return $query->where('status', '!=', 'draft');
    }

    public function scopeActiveDraft($query)
    {
        return $query
            ->where('status', 'draft')
            ->where('draft_expires_at', '>', now());
    }

    public function isPending(): bool
    {
        return $this->status === 'pending';
    }

    public function isCancelled(): bool
    {
        return $this->status === 'cancelled';
    }

    /** Solo el checkout descuenta stock, y siempre deja su clave. Los pedidos de ejemplo se crean sin tocarlo. */
    public function tookStock(): bool
    {
        return $this->checkout_idempotency_key !== null;
    }

    /** Hasta cuándo se guardan sus unidades esperando el pago, o null si no hay nada que esperar. */
    public function payUntil(): ?CarbonInterface
    {
        return $this->isPending() && $this->tookStock()
            ? $this->updated_at->copy()->addMinutes(self::PAYMENT_WINDOW_MINUTES)
            : null;
    }

    /** Etiqueta legible del estado para mostrar en el frontend */
    public function getStatusLabelAttribute(): string
    {
        return match($this->status) {
            'draft'      => 'Propuesta sin confirmar',
            'pending'    => 'Pendiente',
            'paid'       => 'Pagado',
            'processing' => 'En preparación',
            'shipped'    => 'Enviado',
            'delivered'  => 'Entregado',
            'cancelled'  => 'Cancelado',
            default      => $this->status,
        };
    }
}
