import api from './axios'; 

export const sendAttendanceEvent = (event) => api.post('/attendance-intelligence/attendance-event/events', event);
export const getAttendanceClock = (nik) => api.get(`/attendance-intelligence/attendance-event/clock/${encodeURIComponent(nik)}`);