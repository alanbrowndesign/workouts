import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

type Props = {
  title: string;
  subtitle?: string;
  back?: { to: string; params?: Record<string, string>; label?: string };
  action?: ReactNode;
};

export function ScreenHeader({ title, subtitle, back, action }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/80 px-4 pb-3 pt-4 backdrop-blur-md">
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        {back && (
          <Link
            to={back.to}
            params={back.params as never}
            className="tap-target -ml-2 flex items-center justify-center rounded-full px-2 text-accent"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="ml-1 text-base">{back.label ?? 'Back'}</span>
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold leading-tight">{title}</h1>
          {subtitle && (
            <p className="truncate text-sm text-fg-muted">{subtitle}</p>
          )}
        </div>
        {action && <div className="flex shrink-0 items-center">{action}</div>}
      </div>
    </header>
  );
}
