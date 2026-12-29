<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Las opiniones nacen ocultas y se publican al aprobarlas. Las que ya estaban vienen de los datos de ejemplo, porque
     * la tienda no tenía dónde escribirlas: quedan por revisar en el panel, sin borrar ninguna, y dejan de contar en el
     * promedio de su producto.
     */
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->boolean('is_approved')->default(false)->change();
        });

        DB::table('reviews')->update(['is_approved' => false]);
        DB::table('products')->update(['rating_avg' => 0, 'reviews_count' => 0]);
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->boolean('is_approved')->default(true)->change();
        });
    }
};
