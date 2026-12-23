<?php

namespace App\Providers;

use Illuminate\Support\Facades\Mail;
use Illuminate\Support\ServiceProvider;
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
        Password::defaults(fn () => Password::min(8)->numbers());

        // Por la API y no por SMTP: el plan gratis de Render bloquea los puertos de correo.
        // El tope de segundos evita que un correo trabado deje ocupado al servidor.
        Mail::extend('brevo', fn (array $config) => (new BrevoTransportFactory(client: $config['client'] ?? HttpClient::create(['max_duration' => 15])))
            ->create(new Dsn('brevo+api', 'default', config('services.brevo.key'))));
    }
}
