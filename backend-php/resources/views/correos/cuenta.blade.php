{{--
    Tablas y estilos en línea: es lo que entienden todos los programas de correo.
    Lo marcado con «mso» es para Outlook, que no conoce el ancho máximo ni el relleno de los enlaces.
    Los títulos usan la letra gruesa que trae cada sistema: Windows y Mac, iPhone, y Android.
--}}
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>{{ $titulo }}</title>
</head>
<body style="margin:0;padding:0;background-color:#e4e6e3;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e4e6e3">
        <tr>
            <td align="center" style="padding:24px 12px 40px;">
                <!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:560px;color:#15130f;font-family:Archivo,Arial,Helvetica,sans-serif;">
                    <tr>
                        <td bgcolor="#ffb800" style="padding:15px 28px 13px;border-bottom:4px solid #15130f;font-family:Impact,HelveticaNeue-CondensedBlack,sans-serif-black,'Arial Black',sans-serif;font-weight:normal;font-size:28px;line-height:1;">iStore Chile</td>
                    </tr>
                    <tr>
                        <td><img src="{{ config('app.frontend_url') }}/correo/{{ $foto }}" width="560" alt="" style="display:block;width:100%;height:auto;border:0;"></td>
                    </tr>
                    <tr>
                        <td style="padding:30px 28px 0;">
                            <h1 style="margin:0;font-family:Impact,HelveticaNeue-CondensedBlack,sans-serif-black,'Arial Black',sans-serif;font-weight:normal;font-size:40px;line-height:1;text-transform:uppercase;">{{ $titulo }}</h1>
                            <p style="margin:16px 0 0;font-size:18px;line-height:1.5;">{{ $texto }}</p>
                        </td>
                    </tr>
@yield('detalle')
                    <tr>
                        <td style="padding:26px 28px 0;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td bgcolor="#15130f" style="border-radius:6px;mso-padding-alt:16px 26px;"><a href="{{ $enlace }}" style="display:inline-block;padding:16px 26px;color:#fffaf0;font-size:18px;font-weight:bold;line-height:1.2;text-decoration:none;">{{ $boton }}</a></td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:26px 28px 32px;">
                            <p style="margin:0;font-size:16px;line-height:1.5;">{{ $nota }}</p>
                            <p style="margin:24px 0 0;padding-top:18px;border-top:2px dashed #15130f;color:#5b5951;font-size:14px;line-height:1.5;">iStore Chile es una tienda de demostración: no vende de verdad. Si el botón no abre, copia esta dirección en tu navegador:<br><a href="{{ $enlace }}" style="color:#5b5951;word-break:break-all;">{{ $enlace }}</a></p>
                        </td>
                    </tr>
                </table>
                <!--[if mso]></td></tr></table><![endif]-->
            </td>
        </tr>
    </table>
</body>
</html>
