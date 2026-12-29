<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\DefaultValueBinder;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Lo que hace la administración con las categorías, los productos y las cifras. */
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

    #[DataProvider('remainingStock')]
    public function test_a_sale_during_an_edit_stops_the_whole_update(int $stock, string $message): void
    {
        $product = Product::factory()->create(['price' => 1000, 'stock' => $stock + 1]);
        $seen = $product->stock;
        $product->decrement('stock');

        $this->putJson("/api/products/{$product->id}", ['price' => 2000, 'stock' => 8, 'stock_seen' => $seen])
            ->assertConflict()->assertExactJson([
                'error' => "El stock cambió mientras lo editabas: ahora {$message}.",
                'code' => 'STOCK_CHANGED',
                'stock' => $stock,
            ]);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'price' => 1000, 'stock' => $stock]);

        $this->putJson("/api/products/{$product->id}", ['stock' => 8, 'stock_seen' => (string) $stock])
            ->assertOk()->assertJsonPath('data.stock', 8);
    }

    /** @return array<string, array{int, string}> */
    public static function remainingStock(): array
    {
        return [
            'varias' => [4, 'hay 4 unidades'],
            'una' => [1, 'hay 1 unidad'],
            'ninguna' => [0, 'no quedan unidades'],
        ];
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
            'stock visto con decimales' => ['stock_seen', 1.5],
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

    public function test_orders_of_the_same_second_are_not_repeated_between_pages(): void
    {
        $this->freezeSecond();
        foreach (range(1, 5) as $number) {
            Order::create(['user_id' => auth()->id(), 'status' => 'paid', 'subtotal' => $number, 'total' => $number]);
        }

        foreach (['/api/orders', '/api/admin/orders'] as $address) {
            $totals = array_merge(...array_map(fn (int $page): array => $this->getJson("{$address}?per_page=2&page={$page}")->json('data.*.total'), [1, 2, 3]));
            $this->assertSame([5, 4, 3, 2, 1], $totals);
        }
    }

    public function test_the_inventory_is_downloaded_in_excel(): void
    {
        $product = Product::factory()->create(['name' => 'Micrófono Ñandú', 'price' => 45990, 'stock' => 0]);
        Product::factory()->create(['name' => '=HYPERLINK("https://otro-sitio.example")']);

        $file = $this->get('/api/reports/products')->assertOk()->assertDownload('Inventario_iStore.xlsx')->baseResponse->getFile();

        // El que lo abre no sabe nada de las reglas con que se escribió.
        Cell::setValueBinder(new DefaultValueBinder);
        $rows = IOFactory::load($file->getPathname())->getActiveSheet()->toArray(formatData: false);
        $this->assertSame([$product->id, 'Micrófono Ñandú', $product->category->name, 45990, 0], $rows[1]);
        $this->assertSame('=HYPERLINK("https://otro-sitio.example")', $rows[2][1], 'un nombre no puede salir como fórmula');
    }

    public function test_sales_count_on_the_day_they_happen_in_chile(): void
    {
        // El miércoles a las 23:30 en Chile ya es jueves en la hora del servidor.
        Carbon::setTestNow(Carbon::parse('2026-12-23 23:30', 'America/Santiago'));
        $sell = fn (int $total, string $status, Carbon $when) => Order::create(['status' => $status, 'subtotal' => $total, 'total' => $total])->forceFill(['created_at' => $when, 'paid_at' => $status === 'cancelled' ? null : $when])->save();
        $sell(1000, 'paid', now());
        $sell(500, 'delivered', now()->subHours(23));
        $sell(70, 'shipped', now()->subDays(6));
        $sell(9000, 'cancelled', now());
        $sell(8000, 'paid', now()->subDays(7));

        $this->getJson('/api/admin/stats/sales-trend')->assertOk()->assertExactJson([
            ['dia' => 'Jue', 'fecha' => '17/12', 'ingresos' => 70],
            ['dia' => 'Vie', 'fecha' => '18/12', 'ingresos' => 0],
            ['dia' => 'Sab', 'fecha' => '19/12', 'ingresos' => 0],
            ['dia' => 'Dom', 'fecha' => '20/12', 'ingresos' => 0],
            ['dia' => 'Lun', 'fecha' => '21/12', 'ingresos' => 0],
            ['dia' => 'Mar', 'fecha' => '22/12', 'ingresos' => 0],
            ['dia' => 'Mie', 'fecha' => '23/12', 'ingresos' => 1500],
        ]);
        $this->getJson('/api/estadisticas')->assertOk()->assertExactJson(['kpis' => ['total_revenue' => 9570, 'total_orders' => 4]]);
    }
}
