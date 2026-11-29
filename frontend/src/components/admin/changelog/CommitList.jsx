import { Tag, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

// Release-relevant types stand out; housekeeping types stay muted.
const TYPE_STYLE = {
  feat: 'bg-primary/10 text-primary border-primary/20',
  fix: 'bg-destructive/10 text-destructive border-destructive/20',
  perf: 'bg-primary/10 text-primary border-primary/20',
  revert: 'bg-destructive/10 text-destructive border-destructive/20',
};

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

function relativeTime(iso) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return rtf.format(Math.round(seconds), 'second');
}

export function CommitList({ commits, repoUrl, hasMore, loadingMore, onLoadMore }) {
  if (commits.length === 0) {
    return <div className="py-16 text-center text-sm text-muted-foreground">No commits match this filter.</div>;
  }

  return (
    <div>
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {commits.map((c) => (
          <div key={c.hash} className="flex items-start gap-3 px-4 py-3">
            <div className="w-16 shrink-0 pt-0.5">
              {c.type ? (
                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 font-mono ${TYPE_STYLE[c.type] ?? 'text-muted-foreground'}`}>
                  {c.type}
                </Badge>
              ) : (
                <span className="text-[10px] text-muted-foreground/60 font-mono">—</span>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground break-words">
                {c.breaking && (
                  <AlertTriangle className="inline h-3.5 w-3.5 mr-1 -mt-0.5 text-destructive" aria-label="Breaking change" />
                )}
                {c.scope && <span className="font-semibold">{c.scope}: </span>}
                {c.description}
              </p>
              <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground">
                <span>{c.author}</span>
                <span>·</span>
                <span title={new Date(c.date).toLocaleString()}>{relativeTime(c.date)}</span>
                {c.tags.map((tag) => (
                  <Badge key={tag} className="text-[10px] px-1.5 py-0 gap-1">
                    <Tag className="h-2.5 w-2.5" />
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>

            {repoUrl ? (
              <a
                href={`${repoUrl}/commit/${c.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-muted-foreground hover:text-primary shrink-0 pt-0.5"
              >
                {c.short_hash}
              </a>
            ) : (
              <span className="font-mono text-[11px] text-muted-foreground shrink-0 pt-0.5">{c.short_hash}</span>
            )}
          </div>
        ))}
      </div>

      {hasMore && (
        <div className="flex justify-center pt-4">
          <Button variant="outline" size="sm" onClick={onLoadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      )}
    </div>
  );
}
