/** Rueda que gira mientras algo llega. */
export default function Cargando({ children = 'Cargando...' }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-4 py-24 font-bold">
      <span className="size-10 animate-spin rounded-full border-4 border-current border-t-transparent" />
      {children}
    </div>
  );
}
