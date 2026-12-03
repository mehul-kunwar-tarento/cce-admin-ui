interface MissingSettingProps {
  message: string;
}

// Shown instead of the app when a required setting was not given at build time
export function MissingSetting({ message }: MissingSettingProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="w-96 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-gray-900">The admin console can't start</h1>
        <p className="mt-1 text-sm font-medium text-red-700">{message}</p>
        <p className="mt-2 text-sm text-gray-600">
          Add it to the app's settings, then build or start the app again.
        </p>
      </div>
    </main>
  );
}
