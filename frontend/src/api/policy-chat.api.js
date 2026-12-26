import api from './axios';

export const listChat = () => api.get('/ask-hr/chat');

export const sendChat = (content) => api.post('/ask-hr/chat', { content });