import { CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getAppMeta } from '@/config/apps';
import { getStoredApps } from '@/utils/apps';

// Landing page for apps that are granted but not built yet.
export default function AppComingSoonPage({ code }) {
  const app = getStoredApps()?.find((a) => a.code === code);
  const { icon: Icon, shortName, features } = getAppMeta(code);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-5 px-4">
      <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
        <Icon className="h-8 w-8 text-primary" />
      </div>
      <div className="space-y-2">
        <Badge variant="outline" className="text-[10px] px-2 py-0">Coming soon</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{app?.name ?? shortName}</h1>
        {app?.description && (
          <p className="text-sm text-muted-foreground max-w-md">{app.description}</p>
        )}
      </div>

      {features.length > 0 && (
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 text-left">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
            What&apos;s planned
          </p>
          <ul className="space-y-2">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                {feature}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-muted-foreground max-w-md">
        Your company already has access. This app will open here as soon as it&apos;s released.
      </p>
    </div>
  );
}
