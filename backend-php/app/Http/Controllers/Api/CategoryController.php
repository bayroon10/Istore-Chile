<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\UserFacingException;
use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = Category::query();

        if ($request->has('with_count')) {
            $query->withCount('products');
        }

        $categories = $query->latest()->get();

        return CategoryResource::collection($categories);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|unique:categories,slug',
            'icon' => 'nullable|string',
        ]);

        $data = \Illuminate\Support\Arr::only($validated, ['name', 'slug', 'icon']);
        $data['slug'] = $data['slug'] ?? \Illuminate\Support\Str::slug($data['name']);

        if (Category::where('slug', $data['slug'])->exists()) {
            throw new UserFacingException('Ya hay una categoría con ese nombre.');
        }

        return new CategoryResource(Category::create($data));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Category $category)
    {
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'slug' => 'sometimes|required|string|unique:categories,slug,' . $category->id,
            'icon' => 'sometimes|nullable|string',
        ]);

        $data = \Illuminate\Support\Arr::only($validated, ['name', 'slug', 'icon']);
        $category->update($data);

        return new CategoryResource($category);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Category $category)
    {
        // Validar si tiene productos asociados antes de borrar
        if ($category->products()->count() > 0) {
            throw new UserFacingException('Esta categoría tiene productos. Pásalos a otra antes de borrarla.');
        }

        $category->delete();

        return response()->json(['message' => 'Categoría borrada.']);
    }
}
