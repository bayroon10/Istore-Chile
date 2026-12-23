<?php

namespace App\Services\Chatbot\Tools;

use App\Models\Product;
use App\Services\Chatbot\Fichas;
use App\Services\Chatbot\ToolContext;
use App\Services\Chatbot\ToolContract;
use App\Services\Chatbot\ToolResult;

final class SearchProductsTool implements ToolContract
{
    private const RETURN_LIMIT = 20;

    private const FETCH_LIMIT = self::RETURN_LIMIT + 1;

    /** Con más resultados que estos no van las fichas técnicas: serían demasiado texto para el modelo. */
    private const SHEET_LIMIT = 12;

    /** Palabras que usan los clientes y que no aparecen en los nombres del catálogo. */
    private const CATEGORY_SYNONYMS = [
        'audio' => 'aud[ií]fono|auricular|micr[oó]fono|parlante',
        'laptop' => 'notebook|port[aá]til|computador',
        'perif' => 'mouse|rat[oó]n|teclado|monitor|pantalla|webcam|c[aá]mara|tableta',
        'componente' => 'procesador|cpu|gpu|tarjeta|memoria|ram|ssd|disco|placa|fuente|ventilador',
    ];

    public function name(): string
    {
        return 'search_products';
    }

    /** @return array<string, mixed> */
    public function declaration(): array
    {
        return [
            'name' => $this->name(),
            'description' => 'Busca productos activos del catálogo por texto y filtros opcionales. Úsala para recomendar, comparar o explicar productos: con pocos resultados incluye la ficha técnica de cada uno.',
            'parameters' => [
                'type' => 'object',
                'properties' => [
                    'query' => [
                        'type' => 'string',
                        'description' => 'Nombre, marca, tipo de producto, categoría, uso («streaming», «viajar») u «oferta». Entre 1 y 100 caracteres.',
                    ],
                    'category' => [
                        'type' => 'string',
                        'description' => 'Nombre exacto de categoría para filtrar.',
                    ],
                    'min_price' => [
                        'type' => 'integer',
                        'description' => 'Precio mínimo en pesos chilenos, entero sin decimales.',
                    ],
                    'max_price' => [
                        'type' => 'integer',
                        'description' => 'Precio máximo en pesos chilenos, entero sin decimales.',
                    ],
                ],
                'required' => ['query'],
            ],
        ];
    }

    /** @return array<string, mixed> */
    public function responseSchema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'results' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'id' => ['type' => 'integer'],
                            'slug' => ['type' => 'string'],
                            'name' => ['type' => 'string'],
                            'category' => ['type' => ['string', 'null']],
                            'price' => ['type' => 'integer'],
                            'compare_price' => ['type' => 'integer'],
                            'stock' => ['type' => 'integer'],
                            'is_active' => ['type' => 'boolean'],
                            'rating_avg' => ['type' => 'number'],
                            'reviews_count' => ['type' => 'integer'],
                            'ficha' => ['type' => 'string'],
                        ],
                    ],
                ],
                'returned_count' => ['type' => 'integer'],
                'has_more' => ['type' => 'boolean'],
            ],
        ];
    }

    /** @return array<string, string|array> */
    public function rules(): array
    {
        return [
            'query' => 'required|string|min:1|max:100',
            'category' => 'nullable|string|max:100',
            'min_price' => 'nullable|integer|min:0|max:100000000',
            'max_price' => 'nullable|integer|min:0|max:100000000',
        ];
    }

    public function requiresAuth(): bool
    {
        return false;
    }

    /**
     * @param array{query: string, category?: string|null, min_price?: int|null, max_price?: int|null} $args
     */
    public function handle(array $args, ToolContext $ctx): ToolResult
    {
        $query = trim($args['query']);
        $minPrice = $args['min_price'] ?? null;
        $maxPrice = $args['max_price'] ?? null;

        if ($query === '') {
            return ToolResult::error('VALIDATION_ERROR', 'La búsqueda debe incluir texto.');
        }

        if ($minPrice !== null && $maxPrice !== null && $minPrice > $maxPrice) {
            return ToolResult::error('INVALID_PRICE_RANGE', 'El precio mínimo no puede superar el precio máximo.');
        }

        $pattern = '%'.mb_strtolower($query).'%';
        $synonyms = array_keys(array_filter(
            self::CATEGORY_SYNONYMS,
            fn (string $words): bool => preg_match("/\\b(?:{$words})/iu", $query) === 1,
        ));
        $slugsForUse = Fichas::slugsParaUso($query);
        $wantsOffers = preg_match('/oferta|descuento|rebaja/iu', $query) === 1;

        $products = Product::query()
            ->select(['id', 'category_id', 'slug', 'name', 'price', 'compare_price', 'stock', 'is_active', 'rating_avg', 'reviews_count'])
            ->with('category:id,name')
            ->where('is_active', true)
            ->where(function ($productQuery) use ($pattern, $synonyms, $slugsForUse, $wantsOffers): void {
                $productQuery
                    ->whereRaw('LOWER(name) LIKE ?', [$pattern])
                    ->orWhereHas('category', fn ($categoryQuery) => $categoryQuery->whereRaw('LOWER(name) LIKE ?', [$pattern]));

                foreach ($synonyms as $category) {
                    $productQuery->orWhereHas('category', fn ($categoryQuery) => $categoryQuery->whereRaw('LOWER(name) LIKE ?', ["%{$category}%"]));
                }
                if ($slugsForUse !== []) {
                    $productQuery->orWhereIn('slug', $slugsForUse);
                }
                if ($wantsOffers) {
                    $productQuery->orWhereColumn('compare_price', '>', 'price');
                }
            })
            ->when(
                $args['category'] ?? null,
                fn ($productQuery, string $category) => $productQuery->whereHas(
                    'category',
                    fn ($categoryQuery) => $categoryQuery->where('name', $category),
                ),
            )
            ->when($minPrice !== null, fn ($productQuery) => $productQuery->where('price', '>=', $minPrice))
            ->when($maxPrice !== null, fn ($productQuery) => $productQuery->where('price', '<=', $maxPrice))
            ->orderBy('id')
            ->limit(self::FETCH_LIMIT)
            ->get();

        $hasMore = $products->count() > self::RETURN_LIMIT;
        $withSheets = $products->count() <= self::SHEET_LIMIT;
        $results = $products
            ->take(self::RETURN_LIMIT)
            ->map(fn (Product $product): array => [
                'id' => (int) $product->id,
                'slug' => $product->slug,
                'name' => $product->name,
                'category' => $product->category?->name,
                'price' => (int) $product->price,
                ...($product->compare_price > $product->price ? ['compare_price' => (int) $product->compare_price] : []),
                'stock' => (int) $product->stock,
                'is_active' => (bool) $product->is_active,
                // Solo la nota: el texto de una opinión lo escribe cualquiera y podría traer órdenes para el modelo.
                ...($product->reviews_count > 0 ? ['rating_avg' => $product->rating_avg, 'reviews_count' => (int) $product->reviews_count] : []),
                ...($withSheets ? array_filter(['ficha' => Fichas::resumen($product->slug)]) : []),
            ])
            ->values()
            ->all();

        return ToolResult::ok([
            'results' => $results,
            'returned_count' => count($results),
            'has_more' => $hasMore,
        ]);
    }
}
