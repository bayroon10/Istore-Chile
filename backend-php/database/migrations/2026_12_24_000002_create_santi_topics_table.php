<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** De qué le hablan a Santi cada día. Son solo cuentas: no hay dónde guardar lo que escribió alguien ni quién fue. */
    public function up(): void
    {
        Schema::create('santi_topics', function (Blueprint $table) {
            $table->id();
            $table->date('day');
            $table->string('topic', 40);
            $table->unsignedInteger('answered')->default(0);
            $table->unsignedInteger('not_found')->default(0);
            $table->unsignedInteger('failed')->default(0);
            $table->unique(['day', 'topic']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('santi_topics');
    }
};
