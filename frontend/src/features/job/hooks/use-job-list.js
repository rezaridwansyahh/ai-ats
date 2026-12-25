import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getJobs, deleteJob, updateJobStatus } from '../api/job.api';

// Job Management's list/stats/delete logic, lifted out of the page.
export function useJobList() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getJobs();
      setJobs(res.data.jobs || []);
    } catch {
      // no-op
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleDeleteJob = async (id) => {
    try {
      await deleteJob(id);
      await fetchJobs();
      toast.success('Job deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to delete job');
      throw err;
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      await updateJobStatus(id, status);
      await fetchJobs();
      toast.success(status === 'Closed' ? 'Job closed' : 'Job reopened');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update job status');
      throw err;
    }
  };

  const stats = useMemo(() => {
    const totalApplicants = jobs.reduce((sum, j) => sum + (j.candidate_count ?? 0), 0);
    const jobsPosted = jobs.length;
    const openJobs = jobs.filter(j => j.status === 'Active' || j.status === 'Running').length;
    const draftJobs = jobs.filter(j => j.status === 'Draft').length;
    return { totalApplicants, jobsPosted, openJobs, draftJobs };
  }, [jobs]);

  return { jobs, loading, stats, fetchJobs, handleDeleteJob, handleUpdateStatus };
}
