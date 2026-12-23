/** Lo que se le exige a una contraseña nueva. El servidor aplica la misma regla. */
export const CONTRASENA_NUEVA = {
  type: 'password',
  autoComplete: 'new-password',
  minLength: 8,
  pattern: '.*[0-9].*',
  title: 'Incluye al menos un número.',
  ayuda: '8 caracteres o más, con al menos un número.',
};
