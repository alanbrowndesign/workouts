import type { ReactNode } from 'react';

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      {body && <p className="text-fg-muted">{body}</p>}
      {action}
    </div>
  );
}
