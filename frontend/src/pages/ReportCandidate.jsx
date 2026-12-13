import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getAll } from '@/api/candidate.api';
import ReportCandidate from '@/components/report-candidate/report-candidate';
import { PageHeader } from '@/components/common';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

export default function ReportCandidatePage() {
  const navigate = useNavigate();
  const location = useLocation();

  // Page and search live in the URL, so returning from the detail page lands
  // on the same rows.
  const [params, setParams] = useSearchParams();
  const page = Math.max(Math.trunc(Number(params.get('page'))) || 1, 1);
  const search = params.get('search') ?? '';

  const [candidates, setCandidates] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const updateParams = (changes) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, value); else next.delete(key);
      });
      return next;
    }, { replace: true });

  const setPage = (value) => updateParams({ page: value > 1 ? String(value) : '' });

  const [searchInput, setSearchInput] = useState(search);
  const appliedSearch = useRef(search);
  const searchTimer = useRef(null);

  const handleSearchChange = (value) => {
    setSearchInput(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      const next = value.trim();
      if (next === appliedSearch.current) return;
      appliedSearch.current = next;
      updateParams({ search: next, page: '' });
    }, SEARCH_DEBOUNCE_MS);
  };

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  // The URL can also change from outside the input, e.g. the sidebar link
  // clearing the search.
  useEffect(() => {
    if (search === appliedSearch.current) return;
    appliedSearch.current = search;
    clearTimeout(searchTimer.current);
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    // Set on cleanup, so a slow response can't overwrite a newer one.
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getAll({ page, pageSize: PAGE_SIZE, search: search || undefined });
        if (cancelled) return;
        setCandidates(res.data.pipelines || []);
        setTotal(res.data.total || 0);
      } catch (err) {
        if (cancelled) return;
        console.error('Fetch error:', err);
        setCandidates([]);
        setTotal(0);
        setError('Failed to load candidates. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [page, search, reloadKey]);

  const handleSelectCandidate = (candidate) => {
    if (!candidate) return;
    navigate(`/report-candidate/${candidate.id}`, { state: { listSearch: location.search } });
  };

  return (
    <div className="space-y-6 p-6">
      <PageHeader
          title="Report"
          highlight="Candidate"
          subtitle="All report in one. Click any other row to view its detailed progress."
      />

      <ReportCandidate
        candidates={candidates}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        search={searchInput}
        onSearchChange={handleSearchChange}
        isFiltered={Boolean(search)}
        loading={loading}
        error={error}
        onRetry={() => setReloadKey((k) => k + 1)}
        onSelectCandidate={handleSelectCandidate}
      />
    </div>
  );
}
