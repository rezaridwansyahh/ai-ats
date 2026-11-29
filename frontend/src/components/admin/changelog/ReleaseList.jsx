import { Sparkles, Bug, Gauge, Undo2, ListChecks, ExternalLink, Tag } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const SECTION_ICON = {
  Features: Sparkles,
  'Bug Fixes': Bug,
  Performance: Gauge,
  Reverts: Undo2,
};

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export function ReleaseList({ releases, currentVersion }) {
  if (releases.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        No releases yet. The first release appears after a <code>feat</code> or <code>fix</code> commit reaches master.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {releases.map((release) => (
        <Card key={release.version}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Tag className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-bold tracking-tight">v{release.version}</h2>
              {release.version === currentVersion && (
                <Badge className="text-[10px] px-2 py-0">Running</Badge>
              )}
              <span className="text-xs text-muted-foreground">{formatDate(release.date)}</span>
              {release.compare_url && (
                <a
                  href={release.compare_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  Compare changes <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {release.sections.map((section) => {
              const Icon = SECTION_ICON[section.title] ?? ListChecks;
              return (
                <div key={section.title}>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                    <Icon className="h-3.5 w-3.5" />
                    {section.title}
                  </p>
                  <ul className="space-y-1.5">
                    {section.items.map((item, i) => (
                      <li key={`${item.commit ?? 'item'}-${i}`} className="flex items-start gap-2 text-sm">
                        <span className="mt-2 h-1 w-1 rounded-full bg-muted-foreground/50 shrink-0" />
                        <span className="flex-1">
                          {item.scope && (
                            <Badge variant="outline" className="mr-1.5 text-[10px] px-1.5 py-0 align-middle">
                              {item.scope}
                            </Badge>
                          )}
                          {item.text}
                        </span>
                        {item.commit && (
                          item.commit_url ? (
                            <a
                              href={item.commit_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-[11px] text-muted-foreground hover:text-primary shrink-0"
                            >
                              {item.commit}
                            </a>
                          ) : (
                            <span className="font-mono text-[11px] text-muted-foreground shrink-0">{item.commit}</span>
                          )
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
