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

    /** Estados de un pedido pagado. */
    public const PAID_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];

    /** La hora de la tienda. La base de datos guarda todo en UTC. */
    public const TIMEZONE = 'America/Santiago';

    /** Minutos que se guarda el stock de un pedido sin pagar. */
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
        'processing_at',
        'shipped_at',
        'delivered_at',
        'refunded_at',
    ];

    protected $casts = [
        'paid_at'           => 'datetime',
        'processing_at'     => 'datetime',
        'shipped_at'        => 'datetime',
        'delivered_at'      => 'datetime',
        'refunded_at'       => 'datetime',
        'draft_expires_at'  => 'datetime',
    ];

    /**
     * El número que ve el cliente, como IST-20260330-0001: el día y el id del pedido, que la base de datos nunca repite.
     * Contar los pedidos del día no sirve, porque dos compras al mismo tiempo sacan el mismo número y una falla.
     *
     * El id se sabe recién después de guardar, así que mientras tanto lleva uno provisional.
     */
    protected static function booted(): void
    {
        static::creating(function (Order $order) {
            $order->order_number = $order->order_number ?: 'IST-' . Str::uuid();
        });

        static::created(function (Order $order) {
            if (Str::isUuid(Str::after($order->order_number, 'IST-'))) {
                $order->order_number = sprintf('IST-%s-%04d', $order->created_at->timezone(self::TIMEZONE)->format('Ymd'), $order->id);
                $order->saveQuietly();
            }
        });
    }

    // Relaciones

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

    // Helpers

    public function isPaid(): bool
    {
        return in_array($this->status, self::PAID_STATUSES, true);
    }

    /** Si Stripe tiene un cobro suyo, que habría que devolver al cancelarlo. */
    public function isRefundable(): bool
    {
        return $this->isPaid() && $this->stripe_payment_id !== null;
    }

    /** Anota cuándo llegó a la etapa en que está. Si volvió atrás, borra las fechas de las etapas que ya no tiene. */
    public function dateStage(): void
    {
        if (! $this->isPaid()) {
            return;
        }

        $this->paid_at ??= now();
        $reached = array_search($this->status, self::PAID_STATUSES, true);

        foreach (['processing_at', 'shipped_at', 'delivered_at'] as $i => $column) {
            if ($i + 1 > $reached) {
                $this->{$column} = null;
            } elseif ($i + 1 === $reached) {
                $this->{$column} ??= now();
            }
        }
    }

    /** Desde cuándo está en su etapa, o null si no está pagado o no quedó anotado. */
    public function stageDate(): ?CarbonInterface
    {
        return $this->isPaid() ? $this->{"{$this->status}_at"} : null;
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

    /** Hasta cuándo se puede pagar, o null si el pedido no espera un pago. */
    public function payUntil(): ?CarbonInterface
    {
        return $this->isPending() && $this->tookStock()
            ? $this->updated_at->copy()->addMinutes(self::PAYMENT_WINDOW_MINUTES)
            : null;
    }

    /** Etiqueta legible del estado para mostrar en el frontend. Lo que se retira en la tienda no viaja. */
    public function getStatusLabelAttribute(): string
    {
        $pickup = $this->shipping_method === 'Retiro';

        return match($this->status) {
            'draft'      => 'Propuesta sin confirmar',
            'pending'    => 'Pendiente',
            'paid'       => 'Pagado',
            'processing' => 'En preparación',
            'shipped'    => $pickup ? 'Listo para retirar' : 'Enviado',
            'delivered'  => $pickup ? 'Retirado' : 'Entregado',
            'cancelled'  => 'Cancelado',
            default      => $this->status,
        };
    }
}
