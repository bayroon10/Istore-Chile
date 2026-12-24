<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Lo que hace la administración con las categorías y los productos. */
class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    }

    public function test_a_category_is_really_renamed_and_deleted(): void
    {
        $category = Category::create(['name' => 'Audio']);

        $this->putJson("/api/categories/{$category->id}", ['name' => 'Audio y música'])->assertOk()->assertJsonPath('data.name', 'Audio y música');
        $this->assertSame('Audio y música', $category->fresh()->name);

        $this->deleteJson("/api/categories/{$category->id}")->assertOk();
        $this->assertModelMissing($category);
    }

    public function test_a_category_with_products_is_not_deleted(): void
    {
        $category = Product::factory()->create()->category;

        $this->deleteJson("/api/categories/{$category->id}")->assertConflict();

        $this->assertModelExists($category);
    }

    public function test_two_categories_cannot_have_the_same_name(): void
    {
        $this->postJson('/api/categories', ['name' => 'Audio'])->assertCreated();
        $this->postJson('/api/categories', ['name' => 'Audio'])->assertConflict()->assertJsonPath('error', 'Ya hay una categoría con ese nombre.');
    }

    public function test_the_address_of_a_product_does_not_change_with_its_name(): void
    {
        $category = Category::create(['name' => 'Audio']);
        $data = ['name' => 'Parlante Ñandú 2', 'category_id' => $category->id, 'price' => 19990, 'stock' => 3];

        $id = $this->postJson('/api/products', $data)->assertCreated()->assertJsonPath('data.slug', 'parlante-nandu-2')->json('data.id');
        $this->postJson('/api/products', $data)->assertCreated()->assertJsonPath('data.slug', 'parlante-nandu-2-2');
        // Con puros números se confundiría con un id.
        $this->postJson('/api/products', ['name' => '2027'] + $data)->assertCreated()->assertJsonPath('data.slug', 'producto-2027');

        $this->putJson("/api/products/{$id}", ['name' => 'Parlante nuevo'])->assertOk()->assertJsonPath('data.slug', 'parlante-nandu-2');
        $this->getJson('/api/products/parlante-nandu-2')->assertOk()->assertJsonPath('data.name', 'Parlante nuevo');
    }

    #[DataProvider('impossibleValues')]
    public function test_impossible_values_are_rejected_without_breaking(string $field, mixed $value): void
    {
        $product = Product::factory()->create(['price' => 1000, 'stock' => 3]);

        $this->putJson("/api/products/{$product->id}", [$field => $value])->assertUnprocessable()->assertJsonValidationErrors($field);

        $this->assertSame([1000, 3], [$product->fresh()->price, $product->fresh()->stock]);
    }

    /** @return array<string, array{string, mixed}> */
    public static function impossibleValues(): array
    {
        return [
            'precio con decimales' => ['price', 1000.5],
            'precio cero' => ['price', 0],
            'precio que no cabe' => ['price', 9_999_999_999],
            'precio anterior con decimales' => ['compare_price', '12.5'],
            'stock negativo' => ['stock', -1],
            'stock que no cabe' => ['stock', 9_999_999_999],
            'categoría que no es un número' => ['category_id', 'abc'],
            'categoría que no existe' => ['category_id', 987654],
        ];
    }

    public function test_a_list_never_comes_whole_even_if_asked(): void
    {
        foreach (range(1, 3) as $number) {
            Order::create(['user_id' => auth()->id(), 'status' => 'paid', 'subtotal' => $number, 'total' => $number]);
        }

        foreach (['/api/orders', '/api/admin/orders'] as $address) {
            $this->getJson("{$address}?per_page=-1")->assertOk()->assertJsonCount(1, 'data');
        }
    }
}
