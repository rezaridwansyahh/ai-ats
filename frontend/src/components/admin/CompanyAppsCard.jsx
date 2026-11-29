import { LayoutGrid } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { getAppMeta } from '@/config/apps';

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

export function CompanyAppsCard({ apps, onToggle, pendingAppId }) {
  const grantedCount = apps.filter((a) => a.granted).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <LayoutGrid className="h-3.5 w-3.5 text-primary" />
          Apps
        </CardTitle>
        <CardDescription className="text-xs">
          {grantedCount} of {apps.length} apps granted. Roles inside the company decide who can open each one.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <div className="divide-y divide-border">
          {apps.map((app) => {
            const { icon: Icon } = getAppMeta(app.code);
            const pending = pendingAppId === app.id;
            const grantedOn = formatDate(app.granted_at);

            return (
              <div key={app.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                      app.granted ? 'bg-primary/10' : 'bg-muted'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${app.granted ? 'text-primary' : 'text-muted-foreground'}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">{app.name}</p>
                      {app.status === 'coming_soon' && (
                        <Badge variant="outline" className="text-[10px] px-2 py-0">Coming soon</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {app.granted
                        ? `Granted${grantedOn ? ` ${grantedOn}` : ''}${app.granted_by_username ? ` by ${app.granted_by_username}` : ''}`
                        : app.description}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={app.granted}
                  disabled={pending}
                  onCheckedChange={(checked) => onToggle(app, checked)}
                  aria-label={`${app.granted ? 'Revoke' : 'Grant'} ${app.name}`}
                />
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
