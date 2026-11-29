import { Lock, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getAppMeta } from '@/config/apps';

// Why a tile is locked, in the words the user can act on.
function lockReason(app) {
  if (!app.granted) return 'Not available for your company yet';
  if (!app.accessible) return 'Ask your company admin for access';
  return null;
}

export function AppTile({ app, onOpen }) {
  const { icon: Icon } = getAppMeta(app.code);
  const locked = !app.accessible;
  const reason = lockReason(app);

  return (
    <button
      type="button"
      onClick={locked ? undefined : () => onOpen(app)}
      disabled={locked}
      aria-disabled={locked}
      className={`group relative flex flex-col text-left rounded-xl border p-5 transition-all duration-150 ${
        locked
          ? 'border-border bg-muted/40 cursor-not-allowed'
          : 'border-border bg-card hover:border-primary/50 hover:shadow-md cursor-pointer'
      }`}
    >
      <div className="flex items-start justify-between">
        <div
          className={`h-11 w-11 rounded-xl flex items-center justify-center ${
            locked ? 'bg-muted' : 'bg-primary/10'
          }`}
        >
          <Icon className={`h-5 w-5 ${locked ? 'text-muted-foreground' : 'text-primary'}`} />
        </div>
        {app.status === 'coming_soon' && (
          <Badge variant="outline" className="text-[10px] px-2 py-0">Coming soon</Badge>
        )}
      </div>

      <h2 className={`mt-4 text-base font-semibold tracking-tight ${locked ? 'text-muted-foreground' : 'text-foreground'}`}>
        {app.name}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground flex-1">
        {app.description}
      </p>

      <div className="mt-4 flex items-center gap-1.5 text-xs font-medium">
        {locked ? (
          <>
            <Lock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{reason}</span>
          </>
        ) : (
          <>
            <span className="text-primary">Open</span>
            <ArrowRight className="h-3.5 w-3.5 text-primary transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </div>
    </button>
  );
}
