import api from './axios';

export const uploadPolicy = ({ file, title, doc_type, effective_from }) => {
  const formData = new FormData();
  formData.append('title', title);
  formData.append('doc_type', doc_type);
  if (effective_from) formData.append('effective_from', effective_from);
  formData.append('file', file);
  return api.post('/ask-hr/policy', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const listPolicies = () => api.get('/ask-hr/policy');

export const getPolicy = (id) => api.get(`/ask-hr/policy/${id}`);

export const updatePolicy = (id, data) => api.put(`/ask-hr/policy/${id}`, data);

export const deletePolicy = (id) => api.delete(`/ask-hr/policy/${id}`);

export const publishPolicy = (id) => api.post(`/ask-hr/policy/${id}/publish`);

export const archivePolicy = (id) => api.post(`/ask-hr/policy/${id}/archive`);