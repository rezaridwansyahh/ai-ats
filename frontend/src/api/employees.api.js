import api from './axios';

export const getEmployees = () => api.get('/people-hub/employee');
export const getEmployeeById = (id) => api.get(`/people-hub/employee/${id}`);
export const createEmployee = (data) => api.post('/people-hub/employee', data);
export const updateEmployee = (id, data) => api.put(`/people-hub/employee/${id}`, data);
export const deleteEmployee = (id) => api.delete(`/people-hub/employee/${id}`);
export const getEmployeeSummary = (id) => api.get(`/people-hub/employee/${id}/summary`);
export const generateEmployeeSummary = (id) => api.post(`/people-hub/employee/${id}/summary`);
export const scanEmployeeDocument = (file) => {
  const form = new FormData();
  form.append('file', file);
  return api.post('/people-hub/employee/scan', form);
};
export const exportEmployees = () => api.get('/people-hub/employee/export', { responseType: 'blob' });