<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\StockChangedException;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Services\CloudinaryService;
use Illuminate\Support\Arr;

class ProductController extends Controller
{
    /** En pesos. Es también lo más que Stripe cobra de una vez. */
    private const MAX_PRICE = 99_999_999;

    private const MAX_STOCK = 1_000_000;

    protected CloudinaryService $cloudinary;

    public function __construct(CloudinaryService $cloudinary)
    {
        $this->cloudinary = $cloudinary;
    }

    /**
     * GET /api/products: los que están a la venta.
     *
     * Filtros: ?search=cable, ?category=audio (slug o id), ?on_sale=1, ?sort=price_asc|price_desc, ?per_page=12
     */
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => 'nullable|string|max:100',
            'category' => 'nullable|string|max:255',
            'sort' => 'nullable|string',
        ]);

        $query = Product::query()
            ->with(['category', 'images', 'primaryImage'])
            ->where('is_active', true);

        if (isset($filters['search'])) {
            $query->matching($filters['search']);
        }

        if (isset($filters['category'])) {
            $category = $filters['category'];
            $query->whereHas('category', fn ($query) => $query->where(preg_match('/^\d{1,18}$/D', $category) ? 'id' : 'slug', $category));
        }

        if ($request->boolean('on_sale')) {
            $query->whereColumn('compare_price', '>', 'price');
        }

        match ($filters['sort'] ?? null) {
            'price_asc' => $query->orderBy('price'),
            'price_desc' => $query->orderByDesc('price'),
            default => $query->latest(),
        };

        // El id desempata: sin él, dos páginas podrían repetir u omitir productos.
        return ProductResource::collection($query->orderByDesc('id')->paginate(max(1, min($request->integer('per_page', 12), 100))));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'category_id' => 'required|integer|exists:categories,id',
            'price' => 'required|integer|between:1,'.self::MAX_PRICE,
            'compare_price' => 'nullable|integer|between:1,'.self::MAX_PRICE,
            'stock' => 'required|integer|between:0,'.self::MAX_STOCK,
            'description' => 'nullable|string',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
        ]);

        return DB::transaction(function () use ($request, $validated) {
            $data = Arr::only($validated, ['name', 'category_id', 'price', 'compare_price', 'stock', 'description']);
            $product = Product::create($data);

            if ($request->hasFile('image')) {
                $uploadResult = $this->cloudinary->uploadImage($request->file('image'));
                $product->images()->create([
                    'image_url' => $uploadResult['image_url'],
                    'public_id' => $uploadResult['public_id'],
                    'is_primary' => true,
                ]);
            }

            return new ProductResource($product->load(['category', 'images']));
        });
    }

    /**
     * Display the specified resource.
     */
    public function show(string $idOrSlug)
    {
        $product = Product::with(['category', 'images', 'primaryImage'])
            ->idOrSlug($idOrSlug)
            ->firstOrFail();

        return new ProductResource($product);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'category_id' => 'sometimes|required|integer|exists:categories,id',
            'price' => 'sometimes|required|integer|between:1,'.self::MAX_PRICE,
            'compare_price' => 'nullable|integer|between:1,'.self::MAX_PRICE,
            'stock' => 'sometimes|required|integer|between:0,'.self::MAX_STOCK,
            'stock_seen' => 'sometimes|required|integer|min:0',
            'description' => 'nullable|string',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
        ]);

        return DB::transaction(function () use ($request, $id, $validated) {
            $product = Product::query()->lockForUpdate()->findOrFail($id);
            if (isset($validated['stock_seen']) && (int) $validated['stock_seen'] !== $product->stock) {
                throw new StockChangedException($product->stock);
            }

            $data = Arr::only($validated, ['name', 'category_id', 'price', 'compare_price', 'stock', 'description']);

            $product->update($data);

            if ($request->hasFile('image')) {
                $uploadResult = $this->cloudinary->uploadImage($request->file('image'));
                
                // Marcar anteriores como no primarias
                $product->images()->update(['is_primary' => false]);
                
                $product->images()->create([
                    'image_url' => $uploadResult['image_url'],
                    'public_id' => $uploadResult['public_id'],
                    'is_primary' => true,
                ]);
            }

            return new ProductResource($product->fresh(['category', 'images']));
        });
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $product = Product::findOrFail($id);
        
        // Eliminar imágenes en Cloudinary antes de borrar el producto
        foreach ($product->images as $image) {
            if ($image->public_id) {
                $this->cloudinary->deleteImage($image->public_id);
            }
        }
        
        $product->delete();

        return response()->json(['message' => 'Producto borrado.']);
    }
}
