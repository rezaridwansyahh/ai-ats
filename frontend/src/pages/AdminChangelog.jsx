import { useEffect, useState } from 'react';
import { GitCommitHorizontal, Tag, ExternalLink, XCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/common';
import { ReleaseList } from '@/components/admin/changelog/ReleaseList';
import { CommitList } from '@/components/admin/changelog/CommitList';
import { getDeployedVersion, getReleases, getCommits } from '@/api/changelog.api';

const PAGE_SIZE = 30;
const ALL_TYPES = 'all';
const TYPE_OPTIONS = [
  { value: ALL_TYPES, label: 'All types' },
  { value: 'feat', label: 'feat — features' },
  { value: 'fix', label: 'fix — bug fixes' },
  { value: 'perf', label: 'perf — performance' },
  { value: 'refactor', label: 'refactor' },
  { value: 'revert', label: 'revert' },
  { value: 'test', label: 'test' },
  { value: 'docs', label: 'docs' },
  { value: 'chore', label: 'chore' },
  { value: 'ci', label: 'ci' },
  { value: 'build', label: 'build' },
  { value: 'style', label: 'style' },
];

const errorMessage = (err, fallback) => err.response?.data?.message || err.message || fallback;

export default function AdminChangelog() {
  const [tab, setTab] = useState('releases');

  const [version, setVersion]   = useState(null);
  const [releases, setReleases] = useState([]);
  const [repoUrl, setRepoUrl]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  const [type, setType]               = useState(ALL_TYPES);
  const [commits, setCommits]         = useState([]);
  const [commitPage, setCommitPage]   = useState(0);
  const [commitTotal, setCommitTotal] = useState(0);
  const [hasMore, setHasMore]         = useState(false);
  const [commitsLoading, setCommitsLoading] = useState(false);
  const [commitsError, setCommitsError]     = useState(null);

  const loadOverview = () =>
    Promise.all([getDeployedVersion(), getReleases()])
      .then(([v, r]) => {
        setVersion(v);
        setReleases(r.releases || []);
        setRepoUrl(r.repo_url || v.repo_url || null);
        setError(null);
      })
      .catch((err) => setError(errorMessage(err, 'Failed to load the changelog')))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadOverview();
  }, []);

  // page 1 replaces the list (new filter), later pages append.
  const loadCommits = async (page, commitType) => {
    setCommitsLoading(true);
    setCommitsError(null);
    try {
      const data = await getCommits({ page, limit: PAGE_SIZE, type: commitType === ALL_TYPES ? undefined : commitType });
      setCommits((prev) => (page === 1 ? data.commits : [...prev, ...data.commits]));
      setCommitPage(data.page);
      setCommitTotal(data.total);
      setHasMore(data.has_more);
      if (data.repo_url) setRepoUrl(data.repo_url);
    } catch (err) {
      setCommitsError(errorMessage(err, 'Failed to load commits'));
    } finally {
      setCommitsLoading(false);
    }
  };

  const openTab = (next) => {
    setTab(next);
    if (next === 'commits' && commitPage === 0) loadCommits(1, type);
  };

  const changeType = (next) => {
    setType(next);
    loadCommits(1, next);
  };

  const refresh = () => {
    setLoading(true);
    loadOverview();
    if (commitPage > 0) loadCommits(1, type);
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Changelog" subtitle="What changed in the codebase, release by release and commit by commit.">
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </PageHeader>

      {/* Deployed build */}
      <div className="rounded-xl border border-border bg-card px-5 py-4 flex items-center gap-6 flex-wrap">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Running version</p>
          <p className="text-2xl font-bold text-foreground mt-0.5">{version ? `v${version.version}` : '—'}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Build</p>
          {version?.commit && repoUrl ? (
            <a
              href={`${repoUrl}/commit/${version.commit}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm text-primary hover:underline mt-1 inline-block"
            >
              {version.commit}
            </a>
          ) : (
            <p className="font-mono text-sm mt-1">{version?.commit || '—'}</p>
          )}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Releases</p>
          <p className="text-sm mt-1">{releases.length}</p>
        </div>
        {repoUrl && (
          <a
            href={`${repoUrl}/releases`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            GitHub releases <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
          {[
            { key: 'releases', label: 'Releases', icon: Tag },
            { key: 'commits', label: 'All commits', icon: GitCommitHorizontal },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => openTab(item.key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === item.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'commits' && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {commitTotal} commit{commitTotal === 1 ? '' : 's'}
            </span>
            <Select value={type} onValueChange={changeType}>
              <SelectTrigger className="h-8 w-48 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {tab === 'releases' ? (
        error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
        ) : (
          <ReleaseList releases={releases} currentVersion={version?.version} />
        )
      ) : commitsError && commits.length === 0 ? (
        <ErrorState message={commitsError} onRetry={() => loadCommits(1, type)} />
      ) : commitsLoading && commits.length === 0 ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
      ) : (
        <CommitList
          commits={commits}
          repoUrl={repoUrl}
          hasMore={hasMore}
          loadingMore={commitsLoading}
          onLoadMore={() => loadCommits(commitPage + 1, type)}
        />
      )}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-destructive">
      <XCircle className="h-8 w-8" />
      <p className="text-sm font-medium">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
    </div>
  );
}
