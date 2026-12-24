<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Lo que hace la administración con las categorías. */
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
}
