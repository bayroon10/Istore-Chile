<?php

namespace App\Exports;

use App\Models\Product;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;
use Maatwebsite\Excel\Concerns\WithStrictNullComparison;
use Maatwebsite\Excel\DefaultValueBinder;
use PhpOffice\PhpSpreadsheet\Cell\Cell;

/** El inventario completo, una fila por producto. Sin WithStrictNullComparison, los agotados salen en blanco y no con un 0. */
class ProductsExport extends DefaultValueBinder implements FromCollection, WithCustomValueBinder, WithHeadings, WithMapping, WithStrictNullComparison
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

    /** Un texto queda como texto. Si no, un nombre que parte con «=» se abre como una fórmula, y Excel la calcula. */
    public function bindValue(Cell $cell, $value): bool
    {
        if (! is_string($value)) {
            return parent::bindValue($cell, $value);
        }

        $cell->setValueExplicit($value);

        return true;
    }
}
