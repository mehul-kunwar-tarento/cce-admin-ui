interface LoginFailedProps {
  onRetry: () => void;
}

// Shown instead of the app when the login server can't be reached at start-up
export function LoginFailed({ onRetry }: LoginFailedProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="w-96 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-gray-900">Login failed</h1>
        <p className="mt-1 text-sm text-gray-600">Could not reach the login server.</p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    </main>
  );
}
