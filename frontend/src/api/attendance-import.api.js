import api from './axios'; 

const importForm = (file, extra = {}) => {
  const form = new FormData();
  form.append('file', file);
  for (const [k, v] of Object.entries(extra)) form.append(k, JSON.stringify(v));
  return form;
};

export const previewAttendanceImport  = (file) => api.post('/attendance-intelligence/attendance-import/preview', importForm(file));
export const validateAttendanceImport = (file, mapping, decisions = {}) => api.post('/attendance-intelligence/attendance-import/validate', importForm(file, { mapping, decisions }));
export const commitAttendanceImport   = (file, mapping, decisions = {}) => api.post('/attendance-intelligence/attendance-import/commit', importForm(file, { mapping, decisions }));
export const undoAttendanceImport     = (id) => api.post(`/attendance-intelligence/attendance-import/${id}/undo`);
export const downloadAttendanceTemplate = () => api.get('/attendance-intelligence/attendance-import/template', { responseType: 'blob' });