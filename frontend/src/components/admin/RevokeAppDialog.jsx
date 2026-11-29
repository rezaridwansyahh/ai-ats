import { AlertTriangle } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

// Revoking cuts every user in the company off from the app on their next
// request, so it is confirmed. Granting is not.
export function RevokeAppDialog({ open, onOpenChange, app, companyName, onConfirm, loading }) {
  const handleConfirm = async () => {
    try {
      await onConfirm(app);
      onOpenChange(false);
    } catch {
      // error handled by parent
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4.5 w-4.5 text-destructive" />
            Revoke {app?.name}?
          </DialogTitle>
          <DialogDescription>
            Every user in <span className="font-semibold text-foreground">{companyName}</span> loses
            access to <span className="font-semibold text-foreground">{app?.name}</span> right away.
            Their data is kept, and access comes back as soon as you grant the app again.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={loading}>
            {loading ? 'Revoking…' : 'Revoke access'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
