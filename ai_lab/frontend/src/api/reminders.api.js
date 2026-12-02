import api from './axios';

export const getReminders = () => api.get('/reminder');
export const markReminderReviewed = (employee_id, jenis) => api.post('/reminder/review', { employee_id, jenis });
export const generateSupervisorSummary = () => api.post('/reminder/supervisor-summary');