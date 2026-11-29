import api from "@/api/axios"

// Every app with `granted` (company owns it) and `accessible` (granted and the
// user's role has a permission in it) for the signed-in user.
export const getMyApps = () => api.get('/app/me').then(res => res.data.apps);
