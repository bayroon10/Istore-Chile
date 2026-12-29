<?php

namespace Tests\Feature\Api;

use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Quién puede opinar, qué se publica y cómo se saca el promedio. */
class ReviewTest extends TestCase
{
    use RefreshDatabase;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->product = Product::factory()->create(['slug' => 'sony-xm5', 'is_active' => true]);
    }

    public function test_a_review_reaches_the_shop_only_after_being_approved(): void
    {
        $buyer = $this->buyer(['name' => 'Ana María Pérez', 'email' => 'ana@example.com']);
        $order = $buyer->orders()->sole();
        Sanctum::actingAs($buyer);

        $this->getJson('/api/products/sony-xm5/review')->assertOk()->assertExactJson(['can_review' => true, 'data' => null]);
        $this->review(4, "  Cómodos.\n\n\n\n\nEl estuche es grande.  ")
            ->assertCreated()
            ->assertJsonPath('data.is_approved', false)
            ->assertJsonPath('data.comment', "Cómodos.\n\nEl estuche es grande.");
        $this->assertSame($order->id, Review::sole()->order_id);

        // Su autora la ve de inmediato. El resto, todavía no.
        $this->getJson('/api/products/sony-xm5/review')->assertJsonPath('data.rating', 4);
        $this->getJson('/api/products/sony-xm5/reviews')->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('rating_avg', null);
        $this->getJson('/api/products/sony-xm5')->assertJsonPath('data.rating_avg', null)->assertJsonPath('data.reviews_count', 0);

        $this->actingAsAdmin();
        $pending = $this->getJson('/api/admin/reviews?status=pending')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.order_number', $order->order_number)
            ->assertJsonPath('data.0.product.slug', 'sony-xm5')
            ->json('data.0');
        $this->decide($pending, true)->assertOk()->assertJsonPath('data.is_approved', true);
        $this->getJson('/api/admin/reviews?status=pending')->assertJsonCount(0, 'data');

        $published = $this->getJson('/api/products/sony-xm5/reviews')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('rating_avg', 4)->assertJsonPath('reviews_count', 1);
        $this->assertSame('Ana', $published->json('data.0.author'));
        foreach (['Pérez', 'ana@example.com', $order->order_number, 'user_id', 'order_number'] as $private) {
            $this->assertStringNotContainsString($private, $published->getContent());
        }
        $this->getJson('/api/products/sony-xm5')->assertJsonPath('data.rating_avg', 4)->assertJsonPath('data.reviews_count', 1);
        $this->getJson('/api/products')->assertJsonPath('data.0.rating_avg', 4)->assertJsonPath('data.0.reviews_count', 1);
    }

    #[DataProvider('unpaidStatuses')]
    public function test_an_order_that_was_not_paid_does_not_allow_a_review(string $status): void
    {
        Sanctum::actingAs($this->buyer(status: $status));

        $this->getJson('/api/products/sony-xm5/review')->assertJsonPath('can_review', false);
        $this->review(5)->assertConflict()->assertJsonPath('error', 'Para opinar de este producto tienes que haberlo comprado.');
        $this->assertDatabaseCount('reviews', 0);
    }

    /** @return array<string, array{string}> */
    public static function unpaidStatuses(): array
    {
        return ['propuesta de Santi' => ['draft'], 'sin pagar' => ['pending'], 'cancelado' => ['cancelled']];
    }

    public function test_buying_something_else_or_seeing_that_another_person_bought_it_is_not_enough(): void
    {
        $this->buyer();
        $other = Product::factory()->create(['is_active' => true]);
        Sanctum::actingAs($this->buyer(product: $other));

        $this->review(5)->assertConflict();
        $this->getJson("/api/products/{$other->id}/review")->assertJsonPath('can_review', true);
    }

    public function test_a_review_leaves_the_shop_when_no_purchase_of_its_author_is_left(): void
    {
        $buyer = $this->buyer();
        $first = $buyer->orders()->sole();
        $second = $this->orderOf($buyer, $this->product);
        $review = $this->published($buyer, 1);
        $this->published($this->buyer(), 5);
        $this->actingAsAdmin();

        $this->putJson("/api/admin/orders/{$second->id}/status", ['status' => 'cancelled'])->assertOk();
        $this->assertRating(3, 2);
        $this->putJson("/api/admin/orders/{$first->id}/status", ['status' => 'cancelled'])->assertOk();
        $this->assertRating(5, 1);

        $this->decide($review->refresh(), true)->assertConflict()->assertJsonPath('error', 'Quien la escribió canceló su compra, así que no se puede publicar.');
    }

    public function test_without_a_session_nobody_can_write(): void
    {
        $this->getJson('/api/products/sony-xm5/review')->assertUnauthorized();
        $this->review(5)->assertUnauthorized();
        $this->deleteJson('/api/products/sony-xm5/review')->assertUnauthorized();
    }

    public function test_a_change_goes_back_to_be_checked_but_sending_the_same_does_not(): void
    {
        $buyer = $this->buyer();
        $this->published($buyer, 5, 'Suenan bien.');
        Sanctum::actingAs($buyer);

        $this->review(5, 'Suenan bien.')->assertOk()->assertJsonPath('data.is_approved', true);
        $this->assertRating(5.0, 1);

        $this->review(2, 'Se echaron a perder.')->assertOk()->assertJsonPath('data.is_approved', false);
        $this->assertDatabaseCount('reviews', 1);
        $this->assertRating(0.0, 0);
        $this->getJson('/api/products/sony-xm5/reviews')->assertJsonCount(0, 'data');
    }

    public function test_the_average_counts_only_what_is_published(): void
    {
        $first = $this->published($this->buyer(), 5);
        $this->published($this->buyer(), 4);
        $this->published($this->buyer(), 4);
        Sanctum::actingAs($this->buyer());
        $this->review(1)->assertCreated();
        $this->assertRating(4.33, 3);

        $this->actingAsAdmin();
        $this->decide($first, false)->assertOk();
        $this->assertRating(4.0, 2);

        $this->deleteJson("/api/admin/reviews/{$first->id}")->assertNoContent();
        $this->assertDatabaseCount('reviews', 3);
        $this->assertRating(4.0, 2);
    }

    public function test_each_person_deletes_only_their_own(): void
    {
        $this->published($this->buyer(), 5);
        $buyer = $this->buyer();
        $this->published($buyer, 1);
        Sanctum::actingAs($buyer);

        $this->deleteJson('/api/products/sony-xm5/review')->assertNoContent();
        $this->assertRating(5.0, 1);
        $this->deleteJson('/api/products/sony-xm5/review')->assertNotFound();
        $this->assertDatabaseCount('reviews', 1);
    }

    public function test_a_review_that_changed_while_it_was_being_read_is_not_published(): void
    {
        $buyer = $this->buyer();
        Sanctum::actingAs($buyer);
        $read = $this->review(5, 'Muy buenos.')->json('data');

        $this->travel(1)->minutes();
        $this->review(5, 'Compren en otra tienda.')->assertOk();

        $this->actingAsAdmin();
        $this->decide($read, true)->assertConflict()->assertJsonPath('error', 'Esta opinión cambió mientras la leías. Recarga la página para ver cómo quedó.');
        $this->assertFalse(Review::sole()->is_approved);
    }

    public function test_only_the_administration_can_review_them(): void
    {
        $review = $this->published($this->buyer(), 5);
        $calls = [
            fn () => $this->getJson('/api/admin/reviews'),
            fn () => $this->decide($review, false),
            fn () => $this->deleteJson("/api/admin/reviews/{$review->id}"),
        ];

        foreach ($calls as $call) {
            $call()->assertUnauthorized();
        }
        Sanctum::actingAs($review->user);
        foreach ($calls as $call) {
            $call()->assertForbidden();
        }
        $this->assertRating(5.0, 1);
    }

    #[DataProvider('invalidReviews')]
    public function test_it_rejects_what_is_not_a_review(array $body, string $field): void
    {
        Sanctum::actingAs($this->buyer());

        $this->putJson('/api/products/sony-xm5/review', $body)->assertUnprocessable()->assertJsonValidationErrors($field);
    }

    /** @return array<string, array{array<string, mixed>, string}> */
    public static function invalidReviews(): array
    {
        return [
            'sin nota' => [['comment' => 'Buenos.'], 'rating'],
            'cero' => [['rating' => 0], 'rating'],
            'seis' => [['rating' => 6], 'rating'],
            'media' => [['rating' => 4.5], 'rating'],
            'texto muy largo' => [['rating' => 5, 'comment' => str_repeat('ñ', 601)], 'comment'],
        ];
    }

    public function test_the_ones_that_say_something_go_first(): void
    {
        $this->published($this->buyer(), 5, 'La más antigua.');
        foreach (range(1, 6) as $rating) {
            $this->travel(1)->minutes();
            $this->published($this->buyer(), min($rating, 5));
        }

        $this->getJson('/api/products/sony-xm5/reviews')->assertOk()
            ->assertJsonCount(6, 'data')
            ->assertJsonPath('meta.total', 7)
            ->assertJsonPath('data.0.comment', 'La más antigua.')
            ->assertJsonPath('data.1.comment', null);
        $this->getJson('/api/products/sony-xm5/reviews?page=2')->assertJsonCount(1, 'data')->assertJsonPath('data.0.rating', 1);
    }

    public function test_the_name_is_hidden_when_it_does_not_look_like_one(): void
    {
        $this->published($this->buyer(['name' => 'https://ofertas.example']), 5);

        $this->getJson('/api/products/sony-xm5/reviews')->assertJsonPath('data.0.author', null);
    }

    public function test_a_product_out_of_the_shop_has_no_reviews_to_read_or_write(): void
    {
        $buyer = $this->buyer();
        $this->product->update(['is_active' => false]);
        Sanctum::actingAs($buyer);

        $this->getJson('/api/products/sony-xm5/reviews')->assertNotFound();
        $this->review(5)->assertNotFound();
        $this->getJson('/api/orders')->assertJsonPath('data.0.items.0.product_slug', null);
    }

    public function test_the_buyers_orders_say_what_they_thought_of_each_product(): void
    {
        $this->published($this->buyer(), 1);
        $buyer = $this->buyer();
        Sanctum::actingAs($buyer);
        $order = $buyer->orders()->sole();

        $this->getJson('/api/orders')->assertJsonPath('data.0.items.0.product_slug', 'sony-xm5')->assertJsonPath('data.0.items.0.my_rating', null);
        $this->review(4)->assertCreated();
        $this->getJson('/api/orders')->assertJsonPath('data.0.items.0.my_rating', 4);
        $this->getJson("/api/orders/{$order->id}")->assertJsonPath('data.items.0.my_rating', 4);

        $this->actingAsAdmin();
        $this->assertArrayNotHasKey('my_rating', $this->getJson('/api/admin/orders')->assertOk()->json('data.0.items.0'));
    }

    public function test_a_review_is_hidden_unless_someone_approves_it(): void
    {
        DB::table('reviews')->insert(['user_id' => $this->buyer()->id, 'product_id' => $this->product->id, 'rating' => 5]);

        $this->assertFalse(Review::sole()->is_approved);
    }

    /** Alguien con un pedido del producto. */
    private function buyer(array $attributes = [], string $status = 'paid', ?Product $product = null): User
    {
        $user = User::factory()->create($attributes);
        $this->orderOf($user, $product ?? $this->product, $status);

        return $user;
    }

    private function orderOf(User $user, Product $product, string $status = 'paid'): Order
    {
        $order = Order::create([
            'user_id' => $user->id,
            'order_number' => 'IST-'.fake()->unique()->numerify('########'),
            'shipping_name' => $user->name, 'shipping_phone' => '1', 'shipping_street' => 'Calle 1', 'shipping_city' => 'Arica', 'shipping_region' => 'Arica',
            'shipping_method' => 'Retiro', 'status' => $status, 'subtotal' => $product->price, 'shipping_cost' => 0, 'discount' => 0, 'total' => $product->price,
        ]);
        $order->items()->create(['product_id' => $product->id, 'product_name' => $product->name, 'product_price' => $product->price, 'quantity' => 1, 'subtotal' => $product->price]);

        return $order;
    }

    private function review(int $rating, ?string $comment = null)
    {
        return $this->putJson('/api/products/sony-xm5/review', ['rating' => $rating, 'comment' => $comment]);
    }

    private function published(User $buyer, int $rating, ?string $comment = null): Review
    {
        return Review::create(['user_id' => $buyer->id, 'product_id' => $this->product->id, 'rating' => $rating, 'comment' => $comment, 'is_approved' => true]);
    }

    /** Lo que manda el panel: qué hacer con una opinión y la fecha de la versión que se leyó. */
    private function decide(Review|array $review, bool $approved)
    {
        return $this->putJson("/api/admin/reviews/{$review['id']}", ['is_approved' => $approved, 'updated_at' => $review['updated_at']]);
    }

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    }

    private function assertRating(float $average, int $count): void
    {
        $this->product->refresh();
        $this->assertSame([$average, $count], [$this->product->rating_avg, (int) $this->product->reviews_count]);
    }
}
