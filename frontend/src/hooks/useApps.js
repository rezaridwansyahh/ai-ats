import { useCallback, useEffect, useState } from 'react';
import { getMyApps } from '@/api/apps.api';
import { getStoredApps, storeApps } from '@/utils/apps';

// App access for the signed-in user. Starts from the copy saved at login and
// fetches when there is none (sessions that started before multi-app) or
// when `fresh` is set (the picker always wants current grants).
export function useApps({ fresh = false } = {}) {
  const [apps, setApps] = useState(() => (fresh ? null : getStoredApps()));
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const next = await getMyApps();
      storeApps(next);
      setApps(next);
      return next;
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load apps');
      return null;
    }
  }, []);

  useEffect(() => {
    if (apps === null) refresh();
    // Only the initial load is automatic; callers use refresh() afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { apps, loading: apps === null && !error, error, refresh };
}
