import { ChevronsUpDown, LayoutGrid, Lock, Check } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getAppMeta } from '@/config/apps';

export function AppSwitcher({ apps, activeCode, onSelect, onShowAll }) {
  const active = apps?.find((a) => a.code === activeCode);
  const { icon: ActiveIcon, shortName } = getAppMeta(activeCode);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2.5 w-full rounded-lg border border-sidebar-border bg-card px-2.5 py-2 text-left hover:bg-sidebar-accent/60 transition-colors"
        >
          <div className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
            <ActiveIcon className="h-3.5 w-3.5 text-primary" />
          </div>
          <span className="flex-1 truncate text-[13px] font-semibold text-foreground">
            {active?.name ?? shortName}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Switch app
        </DropdownMenuLabel>
        {(apps || []).map((app) => {
          const { icon: Icon } = getAppMeta(app.code);
          const isActive = app.code === activeCode;
          return (
            <DropdownMenuItem
              key={app.id}
              disabled={!app.accessible}
              onSelect={() => { if (!isActive) onSelect(app); }}
              className="gap-2.5"
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1 truncate">{app.name}</span>
              {isActive && <Check className="h-3.5 w-3.5 text-primary" />}
              {!app.accessible && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onShowAll} className="gap-2.5">
          <LayoutGrid className="h-4 w-4" />
          All apps
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
