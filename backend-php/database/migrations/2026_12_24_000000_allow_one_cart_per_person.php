<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Una sola bolsa por cuenta y por visita. Antes, dos consultas al mismo tiempo creaban dos, y lo que la persona
     * agregaba podía quedar en la que no se ve.
     *
     * Si ya hay repetidas, la primera se queda con los productos que le faltan. Las otras quedan sin dueño, sin borrar nada.
     */
    public function up(): void
    {
        foreach (['user_id', 'session_id'] as $owner) {
            DB::table('carts')
                ->whereNotNull($owner)
                ->groupBy($owner)
                ->havingRaw('COUNT(*) > 1')
                ->pluck($owner)
                ->each(fn ($value) => $this->merge($owner, $value));
        }

        Schema::table('carts', function (Blueprint $table) {
            $table->dropIndex(['session_id']);
            $table->unique('user_id');
            $table->unique('session_id');
        });
    }

    public function down(): void
    {
        Schema::table('carts', function (Blueprint $table) {
            $table->dropUnique(['user_id']);
            $table->dropUnique(['session_id']);
            $table->index('session_id');
        });
    }

    private function merge(string $owner, int|string $value): void
    {
        $carts = DB::table('carts')->where($owner, $value)->orderBy('id')->pluck('id');
        $first = $carts->shift();

        foreach (DB::table('cart_items')->whereIn('cart_id', $carts)->orderBy('id')->get() as $item) {
            if (DB::table('cart_items')->where('cart_id', $first)->where('product_id', $item->product_id)->doesntExist()) {
                DB::table('cart_items')->where('id', $item->id)->update(['cart_id' => $first]);
            }
        }

        DB::table('carts')->whereIn('id', $carts)->update([$owner => null]);
    }
};
