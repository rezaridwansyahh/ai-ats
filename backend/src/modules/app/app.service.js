import AppModel from './app.model.js';
import CompanyModel from '../company/company.model.js';
import { clearAppGrantCache } from '../../shared/middleware/require-app.middleware.js';

// Every new company starts with this app; the rest are granted by a superadmin.
export const DEFAULT_APP_CODE = 'smart-recruitment';

class AppService {
  async getAll() {
    return await AppModel.findAll();
  }

  // `role` is the role array carried in the JWT / returned by RoleModel.
  async getForUser(companyId, role) {
    const roleIds = (role || []).map((r) => r.id);
    if (!companyId || roleIds.length === 0) {
      const apps = await AppModel.findAll();
      return apps.map((a) => ({ ...a, granted: false, accessible: false }));
    }
    return await AppModel.findForUser(companyId, roleIds);
  }

  async getForCompany(companyId) {
    const company = await CompanyModel.findById(companyId);
    if (!company) throw { status: 404, message: 'Company not found' };
    return await AppModel.findForCompany(companyId);
  }

  async getGrantedCodesByCompany() {
    const rows = await AppModel.findGrantedCodesByCompany();
    return new Map(rows.map((r) => [r.company_id, r.app_codes]));
  }

  async setGrant(companyId, appId, granted, grantedBy) {
    if (typeof granted !== 'boolean') throw { status: 400, message: 'granted must be a boolean' };

    const company = await CompanyModel.findById(companyId);
    if (!company) throw { status: 404, message: 'Company not found' };
    const app = await AppModel.findById(appId);
    if (!app) throw { status: 404, message: 'App not found' };

    if (granted) {
      await AppModel.grant(companyId, appId, grantedBy);
    } else {
      await AppModel.revoke(companyId, appId);
    }
    clearAppGrantCache(companyId);
    return await AppModel.findForCompany(companyId);
  }

  async grantDefault(companyId, grantedBy) {
    await AppModel.grantByCode(companyId, DEFAULT_APP_CODE, grantedBy);
  }
}

export default new AppService();
