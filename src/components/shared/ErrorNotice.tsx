interface ErrorNoticeProps {
  message: string;
}

// A failure shown inline, in red, with the message as the server or the client sent it
export function ErrorNotice({ message }: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      {message}
    </div>
  );
}
