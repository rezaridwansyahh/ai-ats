import portalApi from './portal-axios';

export const getLeavePortal = (token) => portalApi.get(`/portal-leave/${token}`);
export const decideLeavePortal = (token, body) => portalApi.post(`/portal-leave/${token}/decide`, body);