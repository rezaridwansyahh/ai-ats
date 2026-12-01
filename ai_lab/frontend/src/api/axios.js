import axios from 'axios';


const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const tokenProblem = status === 401 || (status === 403 && !err.response?.data?.code);
    if (tokenProblem && import.meta.env.VITE_LOGIN_URL) window.top.location.href = import.meta.env.VITE_LOGIN_URL;
    return Promise.reject(err);
  }
);

export default api;