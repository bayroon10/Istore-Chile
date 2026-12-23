<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\UserFacingException;
use App\Http\Controllers\Controller;
use App\Http\Resources\ReviewResource;
use App\Models\Product;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Opiniones de productos. Las escribe solo quien compró y se publican cuando la administración las aprueba. */
class ReviewController extends Controller
{
    private const PER_PAGE = 6;

    // -------------------------------------------------------
    // PÚBLICAS
    // -------------------------------------------------------

    /** GET /api/products/{idOrSlug}/reviews: las aprobadas. Primero las que cuentan algo, después las que son solo una nota. */
    public function index(string $idOrSlug): AnonymousResourceCollection
    {
        $product = $this->product($idOrSlug);
        $reviews = $product->reviews()
            ->approved()
            ->with('user:id,name')
            ->orderByRaw('comment IS NULL')
            ->latest()
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE);

        return ReviewResource::collection($reviews)->additional([
            'rating_avg' => $product->reviews_count > 0 ? $product->rating_avg : null,
            'reviews_count' => $product->reviews_count,
        ]);
    }

    // -------------------------------------------------------
    // LA PROPIA
    // -------------------------------------------------------

    /** GET /api/products/{idOrSlug}/review: la opinión de quien pregunta, y si puede dejar una. */
    public function mine(Request $request, string $idOrSlug): JsonResponse
    {
        $product = $this->product($idOrSlug);
        $review = $product->reviews()->whereBelongsTo($request->user())->first();

        return response()->json([
            'can_review' => $request->user()->purchaseOf($product) !== null,
            'data' => $review === null ? null : new ReviewResource($review),
        ]);
    }

    /** PUT /api/products/{idOrSlug}/review: la deja o la cambia. Lo que cambia se vuelve a revisar antes de publicarse. */
    public function save(Request $request, string $idOrSlug): ReviewResource
    {
        $product = $this->product($idOrSlug);
        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:600'],
        ]);

        $order = $request->user()->purchaseOf($product)
            ?? throw new UserFacingException('Para opinar de este producto tienes que haberlo comprado.');

        $content = [
            'rating' => (int) $data['rating'],
            'comment' => isset($data['comment']) ? preg_replace('/\R{3,}/u', "\n\n", $data['comment']) : null,
        ];

        $review = $product->reviews()->whereBelongsTo($request->user())->first();
        if ($review?->only(['rating', 'comment']) !== $content) {
            $review = Review::updateOrCreate(
                ['user_id' => $request->user()->id, 'product_id' => $product->id],
                [...$content, 'order_id' => $order->id, 'is_approved' => false],
            );
        }

        return new ReviewResource($review);
    }

    /** DELETE /api/products/{idOrSlug}/review */
    public function destroy(Request $request, string $idOrSlug): Response
    {
        $this->product($idOrSlug)->reviews()->whereBelongsTo($request->user())->firstOrFail()->delete();

        return response()->noContent();
    }

    // -------------------------------------------------------
    // ADMINISTRACIÓN
    // -------------------------------------------------------

    /** GET /api/admin/reviews: todas, o con ?status=pending solo las que faltan por revisar. */
    public function adminIndex(Request $request): AnonymousResourceCollection
    {
        $reviews = Review::query()
            ->with(['user:id,name', 'order:id,order_number', 'product.category', 'product.primaryImage'])
            ->when($request->query('status') === 'pending', fn ($query) => $query->where('is_approved', false))
            ->latest()
            ->orderByDesc('id')
            ->paginate(max(1, min($request->integer('per_page', 15), 100)));

        return ReviewResource::collection($reviews);
    }

    /**
     * PUT /api/admin/reviews/{id}: la publica o la saca de la tienda.
     *
     * Pide la fecha de lo que se leyó en el panel: si su autor la cambió mientras tanto, no se publica algo que nadie revisó.
     */
    public function adminUpdate(Request $request, int $id): ReviewResource
    {
        $data = $request->validate([
            'is_approved' => ['required', 'boolean'],
            'updated_at' => ['required', 'date'],
        ]);

        $review = DB::transaction(function () use ($id, $data) {
            $review = Review::query()->lockForUpdate()->findOrFail($id);

            if (! $review->updated_at->equalTo($data['updated_at'])) {
                throw new UserFacingException('Esta opinión cambió mientras la leías. Recarga la página para ver cómo quedó.');
            }

            $review->update(['is_approved' => (bool) $data['is_approved']]);

            return $review;
        });

        return new ReviewResource($review->load(['user:id,name', 'order:id,order_number', 'product.category', 'product.primaryImage']));
    }

    /** DELETE /api/admin/reviews/{id} */
    public function adminDestroy(int $id): Response
    {
        Review::findOrFail($id)->delete();

        return response()->noContent();
    }

    private function product(string $idOrSlug): Product
    {
        return Product::query()
            ->where(is_numeric($idOrSlug) ? 'id' : 'slug', $idOrSlug)
            ->where('is_active', true)
            ->firstOrFail();
    }
}
