<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/** `php artisan migrate --seed` deja la tienda lista para probarla en el computador. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(CatalogSeeder::class);

        // Las cuentas de ejemplo tienen una clave conocida: son solo para probar en el computador.
        if (! app()->isProduction()) {
            $this->call(ExampleSeeder::class);
        }
    }
}
