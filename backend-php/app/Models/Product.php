<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Product extends Model
{
    use HasFactory;
    protected $fillable = [
        'category_id',
        'name',
        'slug',
        'description',
        'price',
        'compare_price',
        'stock',
        'sku',
        'compatibility',
        'is_active',
        'is_featured',
    ];

    protected $casts = [
        'is_active'   => 'boolean',
        'is_featured' => 'boolean',
        'rating_avg'  => 'float',
    ];

    // -------------------------------------------------------
    // Auto-genera el slug desde el name al crear/actualizar
    // -------------------------------------------------------
    protected static function booted(): void
    {
        static::creating(function (Product $product) {
            if (empty($product->slug)) {
                $product->slug = Str::slug($product->name);
            }
        });

        static::updating(function (Product $product) {
            if ($product->isDirty('name') && empty($product->slug)) {
                $product->slug = Str::slug($product->name);
            }
        });
    }

    // -------------------------------------------------------
    // Relaciones
    // -------------------------------------------------------

    /** Categoría a la que pertenece */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** Todas las imágenes del producto */
    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    /** La imagen principal (is_primary = true) */
    public function primaryImage(): HasOne
    {
        return $this->hasOne(ProductImage::class)->where('is_primary', true);
    }

    /** Reseñas de este producto */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    /** Ítems de órdenes donde aparece este producto */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    // -------------------------------------------------------
    // Helpers
    // -------------------------------------------------------

    /** ¿Hay unidades disponibles? */
    public function isAvailable(): bool
    {
        return $this->is_active && $this->stock > 0;
    }

    /** Cuántas unidades quedan, dicho para quien quiere llevar más. */
    public function stockNotice(): string
    {
        return match (true) {
            $this->stock <= 0 => "«{$this->name}» se agotó.",
            $this->stock === 1 => "Solo queda 1 unidad de «{$this->name}».",
            default => "Solo quedan {$this->stock} unidades de «{$this->name}».",
        };
    }

    /** URL de la imagen principal o null */
    public function getPrimaryImageUrlAttribute(): ?string
    {
        return $this->primaryImage?->image_url;
    }

    /**
     * Recalcula rating_avg y reviews_count con las reseñas aprobadas. La llama el modelo Review en cada cambio.
     *
     * Las dos columnas quedan fuera de $fillable a propósito: solo se escriben aquí. Y la fila se toma antes de contar,
     * para que dos reseñas aprobadas a la vez no se pisen.
     */
    public function recalculateRating(): void
    {
        DB::transaction(function (): void {
            $row = self::query()->whereKey($this->id);
            $row->clone()->lockForUpdate()->value('id');

            $approved = $this->reviews()->approved();
            $row->update([
                'rating_avg'    => round((float) $approved->avg('rating'), 2),
                'reviews_count' => $approved->count(),
            ]);
        });
    }
}
