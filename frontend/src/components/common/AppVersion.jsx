import { APP_VERSION, APP_COMMIT } from '@/config/version';

// The commit is shown on hover so support can match a screenshot to an
// exact build.
export function AppVersion({ className = '' }) {
  return (
    <span
      className={`text-[10px] tabular-nums text-muted-foreground/70 select-all ${className}`}
      title={APP_COMMIT ? `Build ${APP_COMMIT}` : undefined}
    >
      v{APP_VERSION}
    </span>
  );
}
