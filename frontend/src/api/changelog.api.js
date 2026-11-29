import api from "@/api/axios"

// Codebase history of the deployed build — Super Admin only.
export const getDeployedVersion = () => api.get('/changelog/version').then(res => res.data);
export const getReleases = () => api.get('/changelog/releases').then(res => res.data);
export const getCommits = ({ page = 1, limit = 30, type } = {}) =>
  api.get('/changelog/commits', { params: { page, limit, type: type || undefined } }).then(res => res.data);
