<?php

namespace App\Services;

use Illuminate\Support\Str;

/**
 * Fichas técnicas escritas a mano. Es una copia de frontend-react/src/data/fichas.json:
 * e2e/charla.spec.js falla si dejan de ser iguales.
 */
final class Fichas
{
    /** Cómo pide la gente cada uso de las fichas. */
    private const USOS = [
        'video' => 'v[ií]deo|edici[oó]n|editar',
        '3d' => '3d|render|blender|arquitect',
        'programar' => 'program|c[oó]digo|desarroll|software',
        'musica' => 'm[uú]sica|mezcla|producci[oó]n|grabar',
        'estudiar' => 'estudi|universidad|colegio|clases',
        'oficina' => 'oficina|trabaj|teletrabajo|reuniones|planillas',
        'viajar' => 'viaj|avi[oó]n|metro',
        'diseno' => 'dise[nñ]|dibuj|ilustra|fotograf',
        'gamer' => 'gamer|gaming|jugar|juegos|videojuego',
        'ia' => 'ia|inteligencia artificial|machine learning',
        'streaming' => 'stream|twitch|youtube|contenido',
        'deporte' => 'deport|gimnasio|correr|trotar|entrenar',
        'podcast' => 'podcast|locuci[oó]n|entrevista',
    ];

    /** @var array<string, array<string, mixed>>|null */
    private static ?array $fichas = null;

    /** La ficha en una línea, para que el modelo hable de especificaciones sin inventarlas. */
    public static function resumen(string $slug): ?string
    {
        $ficha = self::todas()[$slug] ?? null;
        if ($ficha === null) {
            return null;
        }

        $specs = array_map(fn (array $spec): string => "{$spec[0]}: {$spec[1]}", $ficha['specs'] ?? []);

        return implode(' | ', array_filter([
            $ficha['frase'] ?? null,
            implode('; ', $specs),
            isset($ficha['usos']) ? 'Sirve para: '.implode(', ', $ficha['usos']) : null,
            isset($ficha['ojo']) ? 'Ojo: '.$ficha['ojo'] : null,
        ]));
    }

    /** @return list<string> Slugs de los productos que sirven para el uso que nombra una frase. */
    public static function slugsParaUso(string $frase): array
    {
        $usos = array_keys(array_filter(
            self::USOS,
            fn (string $palabras): bool => preg_match("/\\b(?:{$palabras})/iu", $frase) === 1,
        ));

        return $usos === [] ? [] : array_keys(array_filter(
            self::todas(),
            fn (array $ficha): bool => array_intersect($usos, $ficha['usos'] ?? []) !== [],
        ));
    }

    /**
     * Una palabra corta tiene que calzar desde el principio: «ram» no es «programables».
     *
     * @return list<string> Slugs de los productos que la gente pide con esa palabra, que llega en minúsculas y sin tildes.
     */
    public static function slugsConPalabra(string $palabra): array
    {
        $buscada = mb_strlen($palabra) > 3 ? $palabra : " {$palabra}";

        return array_keys(array_filter(
            self::todas(),
            fn (array $ficha): bool => in_array($palabra, $ficha['usos'], true) || str_contains(Str::ascii(" {$ficha['palabras']}"), $buscada),
        ));
    }

    /** @return array<string, array<string, mixed>> */
    private static function todas(): array
    {
        return self::$fichas ??= json_decode(
            (string) file_get_contents(dirname(__DIR__, 2).'/resources/santi/fichas.json'),
            true,
        ) ?? [];
    }
}
