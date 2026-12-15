import { AlertTriangle } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function CloseJobDialog({ open, onOpenChange, job, onConfirm, loading }) {
  const candidateCount = job?.candidate_count ?? 0;

  const handleConfirm = async () => {
    if (await onConfirm()) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!loading) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" /> Close job
          </DialogTitle>
          <DialogDescription>
            Close <span className="font-semibold text-foreground">{job?.job_title}</span>? This is
            permanent. A closed job cannot be reopened.
          </DialogDescription>
        </DialogHeader>
        <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-foreground">
          <li>It is removed from your careers page and stops accepting applications there.</li>
          <li>
            It no longer appears in AI Screening, Assessment, Interview or Background Check
            {candidateCount > 0 && (
              <>, including its <span className="font-semibold text-foreground">{candidateCount}</span> candidate{candidateCount === 1 ? '' : 's'}</>
            )}.
          </li>
          <li>Candidate data is kept on this page. Offers and onboarding continue as normal.</li>
          <li>Ads on Seek or LinkedIn stay live. Close those on the platform.</li>
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={loading}>
            {loading ? 'Closing…' : 'Close job'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
