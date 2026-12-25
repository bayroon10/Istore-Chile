<?php

namespace App\Models\Concerns;

use Illuminate\Database\Eloquent\Builder;

trait SearchesByName
{
    /**
     * Los que llevan ese texto en el nombre, sin distinguir mayúsculas. % y _ se buscan como letras y no como comodines.
     *
     * Se escapan con ! porque la barra invertida confunde a PDO en PostgreSQL cuando aparece dos veces en la consulta.
     */
    public function scopeNameContains(Builder $query, string $text): void
    {
        $query->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", ['%'.preg_replace('/[!%_]/', '!$0', mb_strtolower($text)).'%']);
    }
}
