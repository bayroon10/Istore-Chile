<?php

namespace Tests\Feature\Api;

use App\Models\User;
use App\Models\Product;
use App\Models\Cart;
use App\Models\CartItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CartControllerTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Test getting the cart when it is empty.
     */
    public function test_can_get_empty_cart(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/cart');

        $response->assertStatus(200)
            ->assertJsonPath('data.items', []);
    }

    /**
     * Test adding items to the cart.
     */
    public function test_can_add_item_to_cart(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $product = Product::factory()->create([
            'price' => 1000,
            'stock' => 10,
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/cart/items', [
            'product_id' => $product->id,
            'quantity' => 2,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.items.0.product_id', $product->id)
            ->assertJsonPath('data.items.0.quantity', 2)
            ->assertJsonPath('data.total_price', 2000);
    }

    /**
     * Test updating the quantity of a cart item.
     */
    public function test_can_update_cart_item_quantity(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $product = Product::factory()->create([
            'price' => 500,
            'stock' => 10,
            'is_active' => true,
        ]);

        // Add item
        $cart = Cart::create(['user_id' => $user->id]);
        CartItem::create([
            'cart_id' => $cart->id,
            'product_id' => $product->id,
            'quantity' => 1,
        ]);

        $response = $this->putJson("/api/cart/items/{$product->id}", [
            'quantity' => 5,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.items.0.quantity', 5)
            ->assertJsonPath('data.total_price', 2500);
    }

    /**
     * Test removing an item from the cart.
     */
    public function test_can_remove_item_from_cart(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $product = Product::factory()->create([
            'price' => 500,
            'stock' => 10,
            'is_active' => true,
        ]);

        $cart = Cart::create(['user_id' => $user->id]);
        CartItem::create([
            'cart_id' => $cart->id,
            'product_id' => $product->id,
            'quantity' => 2,
        ]);

        $response = $this->deleteJson("/api/cart/items/{$product->id}");

        $response->assertStatus(200)
            ->assertJsonPath('data.items', []);
    }

    /**
     * Test clearing the cart.
     */
    public function test_can_clear_cart(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $product = Product::factory()->create([
            'price' => 500,
            'stock' => 10,
            'is_active' => true,
        ]);

        $cart = Cart::create(['user_id' => $user->id]);
        CartItem::create([
            'cart_id' => $cart->id,
            'product_id' => $product->id,
            'quantity' => 2,
        ]);

        $response = $this->deleteJson('/api/cart');

        $response->assertStatus(200)
            ->assertJsonPath('data.items', []);
    }

    /**
     * Test guest cart works with a valid UUIDv4 header.
     */
    public function test_guest_cart_works_with_valid_uuidv4_header(): void
    {
        $uuid = (string) \Illuminate\Support\Str::uuid();
        $product = Product::factory()->create(['price' => 1000, 'stock' => 10, 'is_active' => true]);

        $response = $this->withHeader('X-Session-Id', $uuid)
            ->postJson('/api/cart/items', [
                'product_id' => $product->id,
                'quantity' => 1,
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.items.0.product_id', $product->id);

        $this->assertDatabaseHas('carts', ['session_id' => $uuid]);
    }

    /**
     * The shop also shows a copy of the catalogue whose ids may belong to another database, so the slug decides.
     */
    public function test_slug_decides_the_product_when_the_id_is_from_another_database(): void
    {
        $chosen = Product::factory()->create(['slug' => 'el-elegido', 'stock' => 10, 'is_active' => true]);
        $other = Product::factory()->create(['stock' => 10, 'is_active' => true]);

        foreach ([$other->id, $other->id + 1000] as $foreignId) {
            $this->withHeader('X-Session-Id', (string) \Illuminate\Support\Str::uuid())
                ->postJson('/api/cart/items', ['product_id' => $foreignId, 'product_slug' => 'el-elegido', 'quantity' => 1])
                ->assertCreated()
                ->assertJsonCount(1, 'data.items')
                ->assertJsonPath('data.items.0.product_id', $chosen->id);
        }
    }

    /**
     * A product that left the shop is never swapped for whichever one holds its old id.
     */
    public function test_unknown_slug_adds_nothing_even_if_the_id_exists(): void
    {
        $other = Product::factory()->create(['stock' => 10, 'is_active' => true]);

        $this->withHeader('X-Session-Id', (string) \Illuminate\Support\Str::uuid())
            ->postJson('/api/cart/items', ['product_id' => $other->id, 'product_slug' => 'ya-no-existe', 'quantity' => 1])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Ese producto ya no está en la tienda.');

        $this->assertDatabaseCount('cart_items', 0);
    }

    /**
     * Without a slug the id is still required.
     */
    public function test_adding_requires_a_product(): void
    {
        $this->withHeader('X-Session-Id', (string) \Illuminate\Support\Str::uuid())
            ->postJson('/api/cart/items', ['quantity' => 1])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('product_id');
    }

    /**
     * Test guest cart rejects missing or malformed session ID with HTTP 422 without creating DB rows.
     */
    public function test_guest_cart_rejects_missing_or_malformed_session_id_with_422(): void
    {
        $product = Product::factory()->create(['price' => 1000, 'stock' => 10, 'is_active' => true]);

        // Missing header
        $responseMissing = $this->postJson('/api/cart/items', [
            'product_id' => $product->id,
            'quantity' => 1,
        ]);
        $responseMissing->assertStatus(422);

        // Malformed header
        $responseMalformed = $this->withHeader('X-Session-Id', 'not-a-valid-uuid')
            ->getJson('/api/cart');
        $responseMalformed->assertStatus(422);

        $this->assertDatabaseCount('carts', 0);
    }

    /**
     * Someone who only looks around leaves nothing behind in the database.
     */
    public function test_looking_at_the_bag_does_not_create_it(): void
    {
        $this->withHeader('X-Session-Id', (string) \Illuminate\Support\Str::uuid())
            ->getJson('/api/cart')
            ->assertOk()
            ->assertJsonPath('data.items', [])
            ->assertJsonPath('data.total_items', 0);

        $this->assertDatabaseCount('carts', 0);
    }

    /**
     * What a visitor put in the bag joins the account's bag, up to the units that are left.
     */
    public function test_the_visitor_bag_joins_the_account_bag_once(): void
    {
        $visit = (string) \Illuminate\Support\Str::uuid();
        $user = User::factory()->create();
        [$inBoth, $soldOut, $onlyVisitor] = Product::factory()->count(3)->sequence(['stock' => 4], ['stock' => 0], ['stock' => 9])->create(['price' => 1000, 'is_active' => true]);
        $accountBag = Cart::create(['user_id' => $user->id]);
        $visitorBag = Cart::create(['session_id' => $visit]);
        foreach ([[$accountBag, $inBoth, 3], [$accountBag, $soldOut, 2], [$visitorBag, $inBoth, 2], [$visitorBag, $soldOut, 1], [$visitorBag, $onlyVisitor, 5]] as [$bag, $product, $quantity]) {
            CartItem::create(['cart_id' => $bag->id, 'product_id' => $product->id, 'quantity' => $quantity]);
        }
        Sanctum::actingAs($user);

        // La segunda vez ya no hay nada que unir.
        $this->postJson('/api/cart/sync', ['session_id' => $visit])->assertOk();
        $this->postJson('/api/cart/sync', ['session_id' => $visit])->assertOk();

        $this->assertEqualsCanonicalizing(
            [[$inBoth->id, 4], [$soldOut->id, 1], [$onlyVisitor->id, 5]],
            CartItem::where('cart_id', $accountBag->id)->get()->map(fn (CartItem $item) => [$item->product_id, $item->quantity])->all(),
        );
        $this->assertDatabaseMissing('carts', ['session_id' => $visit]);
    }

    /**
     * The bags that were repeated before this rule keep all their products in the first one.
     */
    public function test_repeated_bags_become_one_without_losing_products(): void
    {
        $migration = require database_path('migrations/2026_12_24_000000_allow_one_cart_per_person.php');
        $migration->down();

        $user = User::factory()->create();
        [$kept, $hidden] = Product::factory()->count(2)->create(['price' => 1000, 'stock' => 9, 'is_active' => true]);
        [$first, $second, $empty] = [Cart::create(['user_id' => $user->id]), Cart::create(['user_id' => $user->id]), Cart::create(['user_id' => $user->id])];
        CartItem::create(['cart_id' => $first->id, 'product_id' => $kept->id, 'quantity' => 1]);
        CartItem::create(['cart_id' => $second->id, 'product_id' => $kept->id, 'quantity' => 3]);
        CartItem::create(['cart_id' => $second->id, 'product_id' => $hidden->id, 'quantity' => 2]);

        $migration->up();

        Sanctum::actingAs($user);
        $items = collect($this->getJson('/api/cart')->assertOk()->json('data.items'));
        $this->assertEqualsCanonicalizing([[$kept->id, 1], [$hidden->id, 2]], $items->map(fn (array $item) => [$item['product_id'], $item['quantity']])->all());
        $this->assertSame([$first->id], Cart::where('user_id', $user->id)->pluck('id')->all());
        $this->assertDatabaseCount('carts', 3);
    }
}
