@extends('correos.cuenta-texto')

@section('detalle')
@foreach ($productos as $producto)
{!! $producto['nombre'] !!} ({!! $producto['cantidad'] !!}): {!! $producto['precio'] !!}
@endforeach
{!! $envio !!}: {!! $costoEnvio !!}
Total: {!! $total !!}

@endsection
