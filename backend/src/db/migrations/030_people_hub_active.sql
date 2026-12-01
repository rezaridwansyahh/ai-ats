BEGIN;

INSERT INTO master_menus (name)
SELECT v.name
FROM (VALUES ('Employees'), ('Workforce Dashboard'), ('Reminders'), ('Excel Import'),
             ('Document Scan'), ('People Settings'), ('AI Credits')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM master_menus m WHERE m.name = v.name);

INSERT INTO mapping_modules_menus (module_id, menu_id)
SELECT mo.id, me.id
FROM master_modules mo
JOIN master_apps a ON a.id = mo.app_id AND a.code = 'people-hub'
JOIN master_menus me ON me.name IN ('Employees', 'Workforce Dashboard', 'Reminders', 'Excel Import',
                                    'Document Scan', 'People Settings', 'AI Credits')
WHERE mo.name = 'People Hub'
ON CONFLICT (module_id, menu_id) DO NOTHING;

INSERT INTO global_permissions (module_menu_id, functionality)
SELECT mm.id, f.functionality
FROM mapping_modules_menus mm
JOIN master_modules mo ON mo.id = mm.module_id
JOIN master_apps a ON a.id = mo.app_id AND a.code = 'people-hub'
CROSS JOIN (VALUES ('read'), ('create'), ('update'), ('delete')) AS f(functionality)
ON CONFLICT (module_menu_id, functionality) DO NOTHING;

INSERT INTO mapping_roles_permissions (role_id, permission_id)
SELECT r.id, gp.id
FROM master_roles r
CROSS JOIN global_permissions gp
JOIN mapping_modules_menus mm ON mm.id = gp.module_menu_id
JOIN master_modules mo ON mo.id = mm.module_id
JOIN master_apps a ON a.id = mo.app_id AND a.code = 'people-hub'
WHERE r.name = 'Admin' AND r.is_system = false AND r.company_id IS NOT NULL
ON CONFLICT (role_id, permission_id) DO NOTHING;

COMMIT;