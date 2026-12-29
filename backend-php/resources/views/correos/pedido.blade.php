@extends('correos.cuenta')

@section('detalle')
                    <tr>
                        <td style="padding:24px 28px 0;">
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:17px;line-height:1.35;">
                                @foreach ($productos as $producto)
                                <tr>
                                    <th scope="row" align="left" style="padding:12px 16px 12px 0;border-top:2px solid #e4e6e3;font-weight:bold;text-align:left;">{{ $producto['nombre'] }}<br><span style="color:#5b5951;font-size:15px;font-weight:normal;">{{ $producto['cantidad'] }}</span></th>
                                    <td align="right" valign="top" style="padding:12px 0;border-top:2px solid #e4e6e3;white-space:nowrap;">{{ $producto['precio'] }}</td>
                                </tr>
                                @endforeach
                                <tr>
                                    <th scope="row" align="left" style="padding:12px 16px 12px 0;border-top:2px solid #e4e6e3;font-weight:normal;text-align:left;">{{ $envio }}</th>
                                    <td align="right" valign="top" style="padding:12px 0;border-top:2px solid #e4e6e3;white-space:nowrap;">{{ $costoEnvio }}</td>
                                </tr>
                            </table>
                            {{-- El total va en su propia tabla: con letra tan grande, en la otra les quitaría ancho a los nombres. --}}
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px dashed #15130f;font-size:17px;line-height:1.35;">
                                <tr>
                                    <th scope="row" align="left" style="padding:16px 16px 0 0;font-weight:bold;text-align:left;">Total</th>
                                    <td align="right" style="padding:16px 0 0;font-family:Impact,HelveticaNeue-CondensedBlack,sans-serif-black,'Arial Black',sans-serif;font-size:34px;line-height:1;white-space:nowrap;">{{ $total }}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
@endsection
