<?php

namespace Database\Seeders;

use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Cuentas, pedidos y opiniones inventadas, para ver el panel con algo adentro. Los correos terminan en .test, que no le
 * pertenece a nadie. Las fechas se cuentan hacia atrás desde hoy.
 */
class ExampleSeeder extends Seeder
{
    private const PASSWORD = 'password123';

    private const SHIPPING_COST = ['Starken' => 3990, 'Chilexpress' => 4500, 'Retiro' => 0];

    /** En qué parte del tiempo que lleva el pedido pasó por cada etapa: 1 es recién hecho y 0 es ahora. */
    private const STAGES = ['paid' => 1, 'processing' => 0.8, 'shipped' => 0.6, 'delivered' => 0.3];

    /** Cliente, estado, hace cuántas horas, ciudad, región, envío y qué lleva. Del más antiguo al más nuevo. */
    private const ORDERS = [
        ['María', 'delivered', 410, 'Santiago', 'Región Metropolitana', 'Starken', ['macbook-pro-16-m3-max-macbook1' => 1]],
        ['Tomás', 'delivered', 140, 'Antofagasta', 'Antofagasta', 'Starken', ['nvidia-geforce-rtx-4070-ti-nvidia2' => 1]],
        ['Josefa', 'delivered', 118, 'Chillán', 'Ñuble', 'Chilexpress', ['audio-technica-ath-m50xbt2-at1' => 1]],
        ['Diego', 'cancelled', 96, 'Temuco', 'La Araucanía', 'Starken', ['samsung-odyssey-g9-49-curved-samsung3' => 1]],
        ['Tomás', 'shipped', 73, 'Antofagasta', 'Antofagasta', 'Chilexpress', ['samsung-990-pro-2tb-nvme-samsung2' => 2]],
        ['María', 'shipped', 50, 'Santiago', 'Región Metropolitana', 'Retiro', ['keychron-q3-pro-qmk-keyc1' => 1, 'logitech-mx-master-3s-logi1' => 1]],
        ['Josefa', 'processing', 26, 'Chillán', 'Ñuble', 'Starken', ['lg-gram-17-2024-lg1' => 1]],
        ['Diego', 'paid', 7, 'Temuco', 'La Araucanía', 'Starken', ['sony-wh-1000xm5-sony1' => 1]],
        ['María', 'paid', 2, 'Santiago', 'Región Metropolitana', 'Chilexpress', ['elgato-wave3-plus-elgato3' => 1]],
    ];

    /** Cliente, producto que compró, nota, si ya se publicó y qué escribió. */
    private const REVIEWS = [
        ['María', 'macbook-pro-16-m3-max-macbook1', 5, true, 'Edito video todo el día y casi no lo escucho. Pesa, eso sí: se siente en la mochila.'],
        ['Tomás', 'nvidia-geforce-rtx-4070-ti-nvidia2', 4, true, 'Corre todo en 1440p. Le bajo una huella porque es enorme y tuve que mover el disco para que cupiera.'],
        ['Josefa', 'audio-technica-ath-m50xbt2-at1', 2, false, 'Suenan bien, pero a la hora me aprietan la cabeza. Si usas lentes, pruébalos antes.'],
    ];

    /** De qué le hablaron a Santi: tema, hace cuántos días, respondidas, buscadas sin encontrar nada y sin contestar. */
    private const TOPICS = [
        ['Audífonos', 1, 9, 1, 0],
        ['Audífonos', 6, 7, 0, 1],
        ['Notebooks', 2, 11, 0, 0],
        ['Celulares', 1, 0, 6, 0],
        ['Pedidos', 1, 5, 0, 0],
        ['Impresoras', 4, 0, 3, 0],
    ];

    public function run(): void
    {
        if (User::where('email', 'admin@istore.test')->exists()) {
            return;
        }

        User::create(['name' => 'Admin de ejemplo', 'email' => 'admin@istore.test', 'password' => self::PASSWORD, 'role' => 'admin']);
        $customers = collect(['María' => 'cliente@istore.test', 'Tomás' => 'tomas@istore.test', 'Josefa' => 'josefa@istore.test', 'Diego' => 'diego@istore.test'])
            ->map(fn (string $email, string $name): User => User::create([
                'name' => "{$name} Ejemplo", 'email' => $email, 'password' => self::PASSWORD, 'role' => 'customer', 'phone' => '+56 9 0000 0000',
            ]));

        foreach (self::ORDERS as [$name, $status, $hours, $city, $region, $method, $items]) {
            $this->order($customers[$name], $status, $hours, $city, $region, $method, $items);
        }

        foreach (self::REVIEWS as [$name, $slug, $rating, $approved, $comment]) {
            $product = Product::where('slug', $slug)->first();
            Review::create([
                'user_id' => $customers[$name]->id,
                'product_id' => $product->id,
                'order_id' => $customers[$name]->orders()->whereRelation('items', 'product_id', $product->id)->value('id'),
                'rating' => $rating,
                'comment' => $comment,
                'is_approved' => $approved,
            ]);
        }

        foreach (self::TOPICS as [$topic, $days, $answered, $notFound, $failed]) {
            DB::table('santi_topics')->insert([
                'day' => now(Order::TIMEZONE)->subDays($days)->toDateString(),
                'topic' => $topic,
                'answered' => $answered,
                'not_found' => $notFound,
                'failed' => $failed,
            ]);
        }
    }

    /** @param array<string, int> $items Cuántas unidades lleva de cada producto, por slug. */
    private function order(User $customer, string $status, int $hours, string $city, string $region, string $method, array $items): void
    {
        $stage = array_search($status, Order::PAID_STATUSES, true);
        $dates = [];

        foreach (Order::PAID_STATUSES as $i => $reached) {
            if ($stage !== false && $i <= $stage) {
                $dates["{$reached}_at"] = now()->subMinutes((int) ($hours * 60 * self::STAGES[$reached]));
            }
        }

        $products = Product::with('primaryImage')->whereIn('slug', array_keys($items))->get();
        $subtotal = $products->sum(fn (Product $product): int => $product->price * $items[$product->slug]);

        // Con la fecha del pedido se arma también su número.
        $order = Order::unguarded(fn (): Order => Order::create([
            'user_id' => $customer->id,
            'shipping_name' => $customer->name,
            'shipping_phone' => $customer->phone,
            'shipping_street' => 'Calle Inventada 123',
            'shipping_city' => $city,
            'shipping_region' => $region,
            'shipping_method' => $method,
            'status' => $status,
            'subtotal' => $subtotal,
            'shipping_cost' => self::SHIPPING_COST[$method],
            'total' => $subtotal + self::SHIPPING_COST[$method],
            'payment_method' => 'stripe',
            'stripe_payment_id' => 'pi_ejemplo_'.Str::lower(Str::random(12)),
            'created_at' => now()->subHours($hours),
            ...$dates,
        ]));

        foreach ($products as $product) {
            $order->items()->create([
                'product_id' => $product->id,
                'product_name' => $product->name,
                'product_price' => $product->price,
                'product_image' => $product->primaryImage?->image_url,
                'quantity' => $items[$product->slug],
                'subtotal' => $product->price * $items[$product->slug],
            ]);
        }
    }
}
