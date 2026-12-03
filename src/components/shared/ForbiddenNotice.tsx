interface ForbiddenNoticeProps {
  action: string; // e.g. "view roles"
  serverMessage?: string; // the gateway's or service's own words
}

// Shown in place of a screen's content when the caller may not use it
export function ForbiddenNotice({ action, serverMessage }: ForbiddenNoticeProps) {
  return (
    <div
      role="alert"
      className="rounded-md border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700"
    >
      <p>You don't have permission to {action}. Ask an administrator if you need access.</p>
      <ServerMessage text={serverMessage} />
    </div>
  );
}

function ServerMessage({ text }: { text?: string }) {
  if (text === undefined || text === '') {
    return null;
  }
  return <p className="mt-1 text-xs text-gray-500">{text}</p>;
}
