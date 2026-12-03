import api from './axios';

export const getSettings = () => api.get('/setting');
export const updateSettings = (data) => api.put('/setting', data);