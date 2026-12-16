import api from './axios'; 

export const getAttendanceSettings = () => api.get('/attendance-intelligence/attendance-setting');
export const updateAttendanceSettings = (data) => api.put('/attendance-intelligence/attendance-setting', data);