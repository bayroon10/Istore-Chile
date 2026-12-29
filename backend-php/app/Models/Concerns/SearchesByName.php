<?php

namespace App\Models\Concerns;

use Illuminate\Database\Eloquent\Builder;

trait SearchesByName
{
    private const ACCENTS = ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n'];

    /**
     * Los que llevan ese texto en el nombre, sin distinguir mayúsculas ni tildes. Si parte con un espacio, solo al principio de
     * una palabra. % y _ se buscan como letras y no como comodines.
     *
     * Se escapan con ! porque la barra invertida confunde a PDO en PostgreSQL cuando aparece dos veces en la consulta.
     */
    public function scopeNameContains(Builder $query, string $text): void
    {
        $name = "' ' || LOWER(name)";
        foreach (self::ACCENTS as $accented => $plain) {
            $name = "REPLACE({$name}, '{$accented}', '{$plain}')";
        }

        $query->whereRaw("{$name} LIKE ? ESCAPE '!'", ['%'.preg_replace('/[!%_]/', '!$0', self::plain($text)).'%']);
    }

    /** En minúsculas y sin tildes. */
    protected static function plain(string $text): string
    {
        return strtr(mb_strtolower($text), self::ACCENTS);
    }
}
