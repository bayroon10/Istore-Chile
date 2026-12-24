<?php

namespace App\Exports;

use App\Models\Product;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;
use Maatwebsite\Excel\Concerns\WithStrictNullComparison;

/** El inventario completo, una fila por producto. Sin WithStrictNullComparison, los agotados salen en blanco y no con un 0. */
class ProductsExport implements FromCollection, WithHeadings, WithMapping, WithStrictNullComparison
{
    public function collection(): Collection
    {
        return Product::with('category')->orderBy('id')->get();
    }

    /** @param  Product  $product */
    public function map($product): array
    {
        return [$product->id, $product->name, $product->category?->name ?? 'Sin categoría', (int) $product->price, (int) $product->stock];
    }

    public function headings(): array
    {
        return ['ID', 'Nombre del Producto', 'Categoría', 'Precio ($)', 'Stock Actual'];
    }
}
