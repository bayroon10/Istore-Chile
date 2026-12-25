<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Symfony\Component\HttpClient\HttpClient;
use Symfony\Component\Mailer\Bridge\Brevo\Transport\BrevoTransportFactory;
use Symfony\Component\Mailer\Transport\Dsn;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Al programar y en las pruebas, buscar un dato fila por fila es un error. En producción solo sería lento.
        Model::preventLazyLoading(! $this->app->isProduction());

        Password::defaults(fn () => Password::min(8)->numbers());

        // Se cuenta por visitante y también por cuenta: así, cambiar de dirección no da más intentos contra la misma cuenta.
        RateLimiter::for('acceso', fn (Request $request) => [
            Limit::perMinute(5)->by($request->ip()),
            Limit::perMinute(10)->by('cuenta:'.Str::lower(is_string($request->input('email')) ? trim($request->input('email')) : '')),
        ]);

        // El segundo es un tope diario para todas las visitas juntas: cuida la cuota gratis de Gemini.
        // Cuando se acaba, la tienda sigue respondiendo con el Santi que funciona sin IA.
        RateLimiter::for('chat', fn (Request $request) => [
            Limit::perMinute(30)->by($request->ip()),
            Limit::perDay(config('santi.max_questions_per_day'))->by('todas'),
        ]);

        // Por la API y no por SMTP: el plan gratis de Render bloquea los puertos de correo.
        // El tope de segundos evita que un correo trabado deje ocupado al servidor.
        Mail::extend('brevo', fn (array $config) => (new BrevoTransportFactory(client: $config['client'] ?? HttpClient::create(['max_duration' => 15])))
            ->create(new Dsn('brevo+api', 'default', config('services.brevo.key'))));
    }
}
