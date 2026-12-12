import api from './axios';

export const getReminders = () => api.get('/people-hub/reminder');
export const markReminderReviewed = (employee_id, jenis) => api.post('/people-hub/reminder/review', { employee_id, jenis });
export const generateSupervisorSummary = () => api.post('/people-hub/reminder/supervisor-summary');