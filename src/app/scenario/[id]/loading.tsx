export default function LoadingScenario() {
  return (
    <main
      className="mx-auto flex min-h-[70vh] max-w-6xl items-center justify-center px-4 py-12"
      role="status"
      aria-live="polite"
    >
      <p className="font-semibold text-teal-800">Opening shared scenario...</p>
    </main>
  );
}
