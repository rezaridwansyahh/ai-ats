import { Ban, RotateCcw } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

// Shared by the list row action and the detail page's header button.
// `job.status === 'Closed'` flips this into the reopen flow — same dialog,
// opposite direction, since both are just updateJobStatus under the hood.
export function CloseJobDialog({ open, onOpenChange, job, onConfirm, loading }) {
  const isClosed = job?.status === 'Closed';
  const applicantCount = job?.candidate_count ?? 0;

  const handleConfirm = async () => {
    try {
      await onConfirm(job.id, isClosed ? 'Active' : 'Closed');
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
            {isClosed ? <RotateCcw className="h-4.5 w-4.5 text-primary" /> : <Ban className="h-4.5 w-4.5 text-amber-500" />}
            {isClosed ? 'Reopen Job' : 'Close Job'}
          </DialogTitle>
          <DialogDescription>
            {isClosed ? (
              <>
                Reopen <span className="font-semibold text-foreground">{job?.job_title}</span>? It will accept new
                applications again once posted or shown on the careers page.
              </>
            ) : (
              <>
                Close <span className="font-semibold text-foreground">{job?.job_title}</span>? It will stop accepting
                new applications and disappear from the public careers page.
                {applicantCount > 0 && (
                  <> The <strong>{applicantCount}</strong> candidate{applicantCount === 1 ? '' : 's'} already in the
                  pipeline stay exactly as they are — nothing about them changes.</>
                )}
                {' '}You can reopen it anytime.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button variant={isClosed ? 'default' : 'destructive'} onClick={handleConfirm} disabled={loading}>
            {loading ? (isClosed ? 'Reopening…' : 'Closing…') : (isClosed ? 'Reopen Job' : 'Close Job')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
