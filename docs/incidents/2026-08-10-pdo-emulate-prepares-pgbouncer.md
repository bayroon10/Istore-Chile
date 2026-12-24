# Los valores verdadero/falso se guardaban mal

Agosto de 2026. Ya está resuelto.

## Qué pasaba

En producción, algunos valores verdadero/falso se guardaban o se leían mal. La tienda no mostraba ningún error, así que era difícil darse cuenta.

## Por qué

Eran dos problemas seguidos:

1. La conexión usaba `ATTR_EMULATE_PREPARES => true`. Con esa opción, PHP arma la consulta por su cuenta y se pierde el tipo de cada valor. Ahí se echaban a perder los verdadero/falso.
2. La cambié a `false` y eso se arregló, pero empezaron a fallar otras consultas. Neon usa PgBouncer, que reparte las conexiones: una consulta preparada en una conexión podía terminar en otra, donde no existe.

Parecían dos errores distintos, pero los dos venían de cómo PHP prepara las consultas. Por eso costó encontrarlo.

## Cómo lo arreglé

Con esta opción en `backend-php/config/database.php`:

```php
PDO::PGSQL_ATTR_DISABLE_PREPARES => true,
```

Ahora PHP manda la consulta y sus valores juntos, sin prepararla antes. Así los valores llegan bien y da lo mismo qué conexión toque.

Para comprobarlo corrí todas las pruebas con PostgreSQL y después hice 10 peticiones seguidas en producción. Salieron bien las 10.

## Qué aprendí

Con SQLite este error no aparece. Por eso las pruebas de GitHub Actions corren con PostgreSQL. Y si cambio algo de la conexión, tengo que probarlo también en Neon, que es donde está PgBouncer.
