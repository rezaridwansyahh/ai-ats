import api from './axios'; 

export const getAttendanceRekap = (params) => api.get('/attendance-intelligence/attendance-rekap', { params });
export const getAttendanceRekapByNik = (nik, params) => api.get(`/attendance-intelligence/attendance-rekap/${encodeURIComponent(nik)}`, { params });
export const exportAttendanceRekap = (params) => api.get('/attendance-intelligence/attendance-rekap/export', { params, responseType: 'blob' });