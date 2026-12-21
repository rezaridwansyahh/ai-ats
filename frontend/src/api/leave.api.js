import api from './axios.js';

export const getLeaveRequests = (params) => api.get('/attendance-intelligence/leave', { params });
export const createLeaveRequest = (body) => api.post('/attendance-intelligence/leave', body);
export const getLeaveLink = (id) => api.get(`/attendance-intelligence/leave/${id}/link`);
export const resendLeaveLink = (id) => api.post(`/attendance-intelligence/leave/${id}/resend`);
export const getLeaveSaldo = (params) => api.get('/attendance-intelligence/leave/saldo', { params });
export const getLeaveSaldoByNik = (nik, params) => api.get(`/attendance-intelligence/leave/saldo/${encodeURIComponent(nik)}`, { params });
export const setLeaveBalance = (nik, body) => api.put(`/attendance-intelligence/leave/balance/${encodeURIComponent(nik)}`, body);