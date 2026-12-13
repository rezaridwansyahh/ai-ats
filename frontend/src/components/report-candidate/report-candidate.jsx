import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';

// Presentational: `candidates` is the current page only. Paging and search
// happen on the server and are owned by the page component.
export default function ReportCandidate({
  candidates, total, page, pageSize, onPageChange,
  search, onSearchChange, isFiltered,
  loading, error, onRetry, onSelectCandidate,
}) {
  const totalPages = Math.ceil(total / pageSize);

  let emptyMessage = 'No candidates yet.';
  if (total > 0) emptyMessage = 'No candidates on this page.';
  else if (isFiltered) emptyMessage = 'No candidates match your search.';

  return (
    <div className='space-y-5'>
      {/* Candidate list — outside any Card, rounded table block */}
      <div className="space-y-3">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Input
              placeholder="Search candidates..."
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              className="max-w-[250px] text-xs"
            />
          </div>
        </div>

        {/* Rounded table block — overflow-x-auto lets narrow viewports scroll
            instead of cramping the columns when one cell's content is long. */}
        <div className="rounded-xl border overflow-hidden bg-card">
          <div className="overflow-x-auto">
            {loading && candidates.length === 0 ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <div className="flex flex-col items-center gap-3 py-10">
                <p role="alert" className="text-xs text-destructive">{error}</p>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onRetry}>
                  Try again
                </Button>
              </div>
            ) : candidates.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-10">{emptyMessage}</p>
            ) : (
              <Table
                className={`min-w-[1180px] table-fixed transition-opacity ${loading ? 'opacity-50' : ''}`}
                aria-busy={loading}
              >
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold uppercase w-[150px] pl-6">Candidate Name</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase w-[200px]">Job</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase w-[160px]">Position</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase w-[200px]">Address</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase w-[200px]">Email</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase w-[200px]">Latest Stage</TableHead>
                  </TableRow>
                </TableHeader>
              <TableBody>
                {candidates.map(candidate => (
                    <TableRow
                      key={candidate.id}
                      onClick={() => onSelectCandidate?.(candidate)}
                      className={'transition-colors cursor-pointer hover:bg-muted/30'}
                    >
                      <TableCell className="text-xs pl-6">
                        <div className="font-medium truncate">{candidate.candidate_name}</div>
                        
                      </TableCell>
                      <TableCell>
                        <div className="text-xs font-mono truncate">{candidate.job_title}</div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground truncate" title={candidate.last_position || ''}>
                        {candidate.last_position || ''}
                      </TableCell>
                      <TableCell className="text-xs font-mono truncate">
                        {candidate.address || ''}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold`}>
                          {candidate.candidate_email}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs font-mono truncate">
                        {candidate.latest_stage_name || ''}
                      </TableCell>
                    </TableRow>
                ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>

        {/* Pagination \u2014 sibling of the table block, outside the rounded border */}
        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" className="h-7 text-xs" disabled={page <= 1} onClick={() => onPageChange(Math.min(page - 1, Math.max(totalPages, 1)))}>
              Previous
            </Button>
            {(() => {
              const pages = [];
              pages.push(1);
              if (page > 3) pages.push('...');
              for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
                pages.push(i);
              }
              if (page < totalPages - 2) pages.push('...');
              if (totalPages > 1) pages.push(totalPages);
              return pages.map((p, idx) =>
                p === '...' ? (
                  <span key={`dots-${idx}`} className="text-xs text-muted-foreground px-1">...</span>
                ) : (
                  <Button
                    key={p}
                    variant={page === p ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 w-7 text-xs p-0"
                    onClick={() => onPageChange(p)}
                  >
                    {p}
                  </Button>
                )
              );
            })()}
            <Button variant="outline" size="sm" className="h-7 text-xs" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              Next
            </Button>
          </div>
          <span className="text-[10px] text-muted-foreground">
            {candidates.length > 0
              ? `Showing ${(page - 1) * pageSize + 1}\u2013${(page - 1) * pageSize + candidates.length} of ${total}`
              : 'No results'}
          </span>
        </div>
      </div>
    </div>
  )
}