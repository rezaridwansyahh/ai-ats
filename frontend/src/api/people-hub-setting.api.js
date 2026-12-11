import api from './axios';

export const getSettings = () => api.get('/people-hub/setting');
export const updateSettings = (data) => api.put('/people-hub/setting', data);