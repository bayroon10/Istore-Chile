<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Product;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ProductControllerTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Test paginated listing of products.
     * Rule: Default per_page should be 12.
     */
    public function test_can_list_paginated_products(): void
    {
        // Arrange
        Product::factory()->count(15)->create(['is_active' => true]);

        // Act
        $response = $this->getJson('/api/products');

        // Assert
        $response->assertStatus(200)
            ->assertJsonCount(12, 'data')
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.total', 15);
    }

    /**
     * Test filtering products by search term.
     */
    public function test_can_filter_products_by_search(): void
    {
        // Arrange
        Product::factory()->create(['name' => 'Microscopio Avanzado', 'is_active' => true]);
        Product::factory()->create(['name' => 'Tubo de Ensayo', 'is_active' => true]);
        Product::factory()->create(['name' => 'Centrífuga Digital', 'is_active' => true]);

        // Act
        $response = $this->getJson('/api/products?search=Microscopio');

        // Assert
        $response->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Microscopio Avanzado');
    }

    /**
     * Symbols are searched as they are, and a search that is not text is rejected instead of breaking.
     */
    public function test_search_takes_symbols_literally(): void
    {
        Product::factory()->create(['name' => 'Bateria al 100% real', 'is_active' => true]);
        Product::factory()->create(['name' => 'Cargador 1000 W', 'is_active' => true]);

        $this->getJson('/api/products?search='.urlencode('100%'))->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Bateria al 100% real');
        $this->getJson('/api/products?search=_')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/products?search[]=cable')->assertUnprocessable();
        $this->getJson('/api/products?category[]=audio')->assertUnprocessable();
    }

    /**
     * People search in Spanish, in plural, without accents and mixing brand, kind and use, while names are in English.
     */
    #[DataProvider('everydaySearches')]
    public function test_everyday_words_find_products_named_in_english(string $search, array $expected): void
    {
        $this->seed(CatalogSeeder::class);

        $names = $this->getJson('/api/products?per_page=48&search='.urlencode($search))->assertOk()->json('data.*.name');

        sort($names);
        $this->assertSame($expected, $names);
    }

    public static function everydaySearches(): array
    {
        $headphones = ['Apple AirPods Pro 2', 'Audio-Technica ATH-M50xBT2', 'Beyerdynamic DT 900 Pro X', 'Bose QuietComfort Ultra', 'Logitech G Pro X 2 Headset', 'Samsung Galaxy Buds3 Pro', 'Sennheiser Momentum 4', 'Sony WH-1000XM5'];

        return [
            ['teclado', ['Das Keyboard 6 Pro', 'Keychron Q3 Pro QMK']],
            ['Audífonos', $headphones],
            ['audifono', $headphones],
            ['mouse logitech', ['Logitech G Pro X Superlight 2', 'Logitech MX Master 3S']],
            ['notebooks gamer', ['ASUS ROG Zephyrus G16', 'Acer Swift X 16 OLED', 'Framework Laptop 16 AMD', 'Razer Blade 15 Advanced']],
            ['monitores para diseño', ['BenQ PD3220U 32" 4K', 'LG UltraGear 27" 4K 144Hz']],
            ['ram', ['Corsair Vengeance DDR5 64GB', 'G.Skill Trident Z5 RGB 32GB']],
            ['silla gamer', []],
        ];
    }

    public function test_accents_in_a_name_do_not_matter(): void
    {
        Product::factory()->create(['name' => 'Silla Ergonómica de Otoño', 'is_active' => true]);

        foreach (['silla ergonomica', 'SILLAS ERGONÓMICAS', 'otono'] as $search) {
            $this->getJson('/api/products?search='.urlencode($search))->assertOk()->assertJsonCount(1, 'data');
        }
    }

    /**
     * Test filtering products by category slug.
     */
    public function test_can_filter_products_by_category_slug(): void
    {
        // Arrange
        $catEquipos = Category::factory()->create(['name' => 'Equipos', 'slug' => 'equipos']);
        $catInsumos = Category::factory()->create(['name' => 'Insumos', 'slug' => 'insumos']);

        Product::factory()->count(3)->create(['category_id' => $catEquipos->id, 'is_active' => true]);
        Product::factory()->count(2)->create(['category_id' => $catInsumos->id, 'is_active' => true]);

        // Act
        $response = $this->getJson('/api/products?category=equipos');

        // Assert
        $response->assertStatus(200)
            ->assertJsonCount(3, 'data');
    }

    /**
     * Test filtering products by category ID.
     */
    public function test_can_filter_products_by_category_id(): void
    {
        // Arrange
        $category = Category::factory()->create();
        Product::factory()->count(5)->create(['category_id' => $category->id, 'is_active' => true]);
        Product::factory()->count(2)->create(['is_active' => true]); // Other categories

        // Act
        $response = $this->getJson("/api/products?category={$category->id}");

        // Assert
        $response->assertStatus(200)
            ->assertJsonCount(5, 'data');
    }

    /**
     * Test that inactive products are excluded from the public listing.
     */
    public function test_cannot_see_inactive_products_in_listing(): void
    {
        // Arrange
        Product::factory()->count(5)->create(['is_active' => true]);
        Product::factory()->count(3)->inactive()->create();

        // Act
        $response = $this->getJson('/api/products');

        // Assert
        $response->assertStatus(200)
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.total', 5);
    }

    /**
     * Test showing a single product by ID.
     */
    public function test_can_show_product_by_id(): void
    {
        // Arrange
        $product = Product::factory()->create(['is_active' => true]);

        // Act
        $response = $this->getJson("/api/products/{$product->id}");

        // Assert
        $response->assertStatus(200)
            ->assertJsonPath('data.id', $product->id)
            ->assertJsonPath('data.name', $product->name);
    }

    /**
     * Test showing a single product by Slug.
     */
    public function test_can_show_product_by_slug(): void
    {
        // Arrange
        $product = Product::factory()->create(['slug' => 'test-product-slug', 'is_active' => true]);

        // Act
        $response = $this->getJson('/api/products/test-product-slug');

        // Assert
        $response->assertStatus(200)
            ->assertJsonPath('data.slug', 'test-product-slug');
    }

    /**
     * Test that per_page is capped at maximum 100 and minimum 1.
     */
    public function test_per_page_is_capped_at_100_and_minimum_1(): void
    {
        Product::factory()->count(110)->create(['is_active' => true]);

        // Requesting 500 should be capped to 100
        $responseMax = $this->getJson('/api/products?per_page=500');
        $responseMax->assertStatus(200)
            ->assertJsonCount(100, 'data')
            ->assertJsonPath('meta.per_page', 100);

        // Requesting 0 or negative should be floored to 1
        $responseMin = $this->getJson('/api/products?per_page=0');
        $responseMin->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.per_page', 1);
    }

    /**
     * Test showing a non-existent product by text slug returns 404 without SQLSTATE[22P02] type error on Postgres.
     */
    public function test_show_non_existent_text_slug_returns_404_without_sql_type_error(): void
    {
        // Act
        $response = $this->getJson('/api/products/non-existent-text-slug-123');

        // Assert
        $response->assertStatus(404);
    }

    public function test_products_can_be_sorted_by_price_and_filtered_by_discount(): void
    {
        foreach ([[300, null], [100, 150], [200, 200]] as [$price, $comparePrice]) {
            \App\Models\Product::factory()->create(['price' => $price, 'compare_price' => $comparePrice, 'is_active' => true]);
        }

        $prices = fn (string $query): array => array_map('intval', array_column($this->getJson("/api/products?{$query}")->assertOk()->json('data'), 'price'));

        $this->assertSame([100, 200, 300], $prices('sort=price_asc'));
        $this->assertSame([300, 200, 100], $prices('sort=price_desc'));
        $this->assertSame([100], $prices('on_sale=1'));
        $this->assertCount(3, $prices('sort=password'));
    }

    public function test_pages_do_not_repeat_products_created_at_the_same_time(): void
    {
        \App\Models\Product::factory()->count(9)->create(['is_active' => true, 'created_at' => now()]);

        $ids = array_merge(...array_map(
            fn (int $page): array => array_column($this->getJson("/api/products?per_page=3&page={$page}")->json('data'), 'id'),
            [1, 2, 3],
        ));

        $this->assertCount(9, array_unique($ids));
    }
}
