<?php

namespace App\Models;

use App\Models\Concerns\SearchesByName;
use App\Services\Fichas;
use Illuminate\Database\Eloquent\Builder;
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
    use SearchesByName;

    /** No dicen qué se busca: «monitor para diseño», «audífonos de Sony». */
    private const FILLER = ['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'para', 'con', 'y', 'en'];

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
        'price'         => 'integer',
        'compare_price' => 'integer',
        'stock'         => 'integer',
        'is_active'     => 'boolean',
        'is_featured'   => 'boolean',
        'rating_avg'    => 'float',
    ];

    /** El slug se pone al crear y no cambia más, aunque cambie el nombre: es la dirección del producto en la tienda. */
    protected static function booted(): void
    {
        static::creating(function (Product $product) {
            $product->slug = $product->slug ?: self::freeSlug($product->name);
        });
    }

    /** El slug de ese nombre o, si ya está ocupado, el mismo con un número al final. */
    private static function freeSlug(string $name): string
    {
        $slug = Str::slug($name);
        // Uno vacío o de puros números se confundiría con un id
        $slug = ctype_digit($slug) || $slug === '' ? trim("producto-{$slug}", '-') : $slug;
        $taken = self::query()->where('slug', 'like', "{$slug}%")->pluck('slug');

        for ($free = $slug, $number = 2; $taken->contains($free); $number++) {
            $free = "{$slug}-{$number}";
        }

        return $free;
    }

    /** Busca por id o por slug. Es un id solo si son puros números que caben en la base. */
    public function scopeIdOrSlug(Builder $query, string $value): void
    {
        $query->where(preg_match('/^\d{1,18}$/D', $value) ? 'id' : 'slug', $value);
    }

    /**
     * Lo que alguien escribe en el buscador. Cada palabra tiene que estar en el nombre, en la categoría o entre las que usa la
     * gente para pedirlo, porque casi todos los nombres vienen en inglés. La tienda busca igual en src/lib/catalogo.js.
     */
    public function scopeMatching(Builder $query, string $search): void
    {
        $words = preg_split('/\s+/', self::plain($search), flags: PREG_SPLIT_NO_EMPTY);

        foreach (array_diff($words, self::FILLER) as $word) {
            // En singular, y si es corta tiene que calzar desde el principio: «ram» no es «Gram».
            $word = preg_replace('/^(.{4,}?)e?s$/u', '$1', $word);
            $text = mb_strlen($word) > 3 ? $word : " {$word}";

            $query->where(fn (Builder $either) => $either
                ->nameContains($text)
                ->orWhereHas('category', fn (Builder $category) => $category->nameContains($text))
                ->orWhereIn('slug', Fichas::slugsConPalabra($word)));
        }
    }

    // Relaciones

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

    // Helpers

    /** ¿Hay unidades disponibles? */
    public function isAvailable(): bool
    {
        return $this->is_active && $this->stock > 0;
    }

    /** Mensaje con las unidades que quedan. */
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
