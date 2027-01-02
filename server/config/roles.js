/**
 * Canonical 11 Employee Roles & Permission Matrix for VMS-AP Backend RBAC.
 * Enforces both role actions AND location hierarchy (District -> Mandal -> Village -> Department).
 */

export const ABOUT_PANCHAYAT_ALLOWED_ROLES = [
  'super_admin',
  'verifier',
  'computer_operator',
  'digital_assistant',
];

export const DRIVE_CATEGORIES = [
  'Images',
  'Documents',
  'Certificates',
  'Reports',
  'Other',
];

export const WORKFLOW_STATUSES = {
  DRAFT: 'draft',
  VERIFIED: 'verified',
  APPROVED: 'approved',
  PUBLISHED: 'published',
  REJECTED: 'rejected',
};

export const ROLE_DEFINITIONS = {
  super_admin: {
    key: 'super_admin',
    label: 'Super Admin',
    rank: 4,
    scopeLevel: 'state',
    canManageOAuth: true,
    canTransferStaff: true,
    canManageEmployees: true,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: true,
    canApprove: true,
    canPublish: true,
    canReject: true,
    allowedModules: [
      'dashboard',
      'web_management',
      'site_appearance',
      'popup_notice',
      'certificates',
      'verification',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'admin',
      'staff_profiles',
      'mapping',
      'facilities',
      'files',
      'employees',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null, // All departments
  },
  district_manager: {
    key: 'district_manager',
    label: 'District Manager',
    rank: 3,
    scopeLevel: 'district',
    canManageOAuth: false,
    canTransferStaff: true,
    canManageEmployees: true,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: true,
    canApprove: true,
    canPublish: true,
    canReject: true,
    allowedModules: [
      'dashboard',
      'web_management',
      'popup_notice',
      'verification',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'admin',
      'staff_profiles',
      'employees',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null,
  },
  mandal_manager: {
    key: 'mandal_manager',
    label: 'Mandal Manager',
    rank: 2,
    scopeLevel: 'mandal',
    canManageOAuth: false,
    canTransferStaff: true,
    canManageEmployees: true,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: true,
    canApprove: true,
    canPublish: true,
    canReject: true,
    allowedModules: [
      'dashboard',
      'web_management',
      'popup_notice',
      'verification',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'admin',
      'staff_profiles',
      'employees',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null,
  },
  secretary: {
    key: 'secretary',
    label: 'Secretary',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: true,
    canManageEmployees: true,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: true,
    canApprove: true,
    canPublish: true,
    canReject: true,
    allowedModules: [
      'dashboard',
      'popup_notice',
      'certificates',
      'verification',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'admin',
      'staff_profiles',
      'employees',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null,
  },
  verifier: {
    key: 'verifier',
    label: 'Verifier',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: true,
    canApprove: true,
    canPublish: true,
    canReject: true,
    allowedModules: [
      'dashboard',
      'web_management',
      'popup_notice',
      'certificates',
      'verification',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'staff_profiles',
      'facilities',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null,
  },
  computer_operator: {
    key: 'computer_operator',
    label: 'Computer Operator',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: false,
    canApprove: false,
    canPublish: true,
    canReject: false,
    allowedModules: [
      'dashboard',
      'web_management',
      'certificates',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'staff_profiles',
      'facilities',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null,
  },
  digital_assistant: {
    key: 'digital_assistant',
    label: 'Digital Assistant',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: false,
    canApprove: false,
    canPublish: true,
    canReject: false,
    allowedModules: [
      'dashboard',
      'web_management',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'staff_profiles',
      'facilities',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: DRIVE_CATEGORIES,
    allowedDepartments: null,
  },
  welfare_assistant: {
    key: 'welfare_assistant',
    label: 'Welfare Assistant',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: true,
    canApprove: false,
    canPublish: true,
    canReject: false,
    allowedModules: [
      'dashboard',
      'verification',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: ['Images', 'Documents', 'Certificates', 'Reports', 'Other'],
    allowedDepartments: ['Welfare', 'Panchayat', 'General'],
  },
  agriculture_assistant: {
    key: 'agriculture_assistant',
    label: 'Agriculture Assistant',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: false,
    canApprove: false,
    canPublish: true,
    canReject: false,
    allowedModules: [
      'dashboard',
      'web_management',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: ['Images', 'Documents', 'Reports', 'Other'],
    allowedDepartments: ['Agriculture', 'Horticulture', 'General'],
  },
  animal_husbandry_assistant: {
    key: 'animal_husbandry_assistant',
    label: 'Animal Husbandry Assistant',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: false,
    canApprove: false,
    canPublish: true,
    canReject: false,
    allowedModules: [
      'dashboard',
      'web_management',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: ['Images', 'Documents', 'Reports', 'Other'],
    allowedDepartments: ['Animal Husbandry', 'General'],
  },
  village_surveyor: {
    key: 'village_surveyor',
    label: 'Village Surveyor',
    rank: 1,
    scopeLevel: 'village',
    canManageOAuth: false,
    canTransferStaff: false,
    canManageEmployees: false,
    canExportReports: true,
    canUpload: true,
    canDirectPublish: true,
    canReplaceDraft: true,
    canReplaceAny: true,
    canDeleteDraft: true,
    canDeleteAny: true,
    canVerify: false,
    canApprove: false,
    canPublish: true,
    canReject: false,
    allowedModules: [
      'dashboard',
      'web_management',
      'modules',
      'announcements',
      'announcements_news',
      'news',
      'events',
      'notifications',
      'reports',
      'profile',
    ],
    allowedCategories: ['Images', 'Documents', 'Reports', 'Other'],
    allowedDepartments: ['Survey & Revenue', 'Revenue', 'Infrastructure', 'General'],
  },
};

const ROLE_ALIASES = new Map([
  ['super admin', 'super_admin'],
  ['super_admin', 'super_admin'],
  ['superadmin', 'super_admin'],
  ['admin', 'super_admin'],
  ['district manager', 'district_manager'],
  ['district_manager', 'district_manager'],
  ['mandal manager', 'mandal_manager'],
  ['mandal_manager', 'mandal_manager'],
  ['secretary', 'secretary'],
  ['panchayat secretary', 'secretary'],
  ['verifier', 'verifier'],
  ['gumastha', 'verifier'],
  ['gumastha_level_1', 'verifier'],
  ['gumastha level_1', 'verifier'],
  ['gumastha level 1', 'verifier'],
  ['verifier / gumastha', 'verifier'],
  ['level_1 verifier', 'verifier'],
  ['computer operator', 'computer_operator'],
  ['computer_operator', 'computer_operator'],
  ['digital assistant', 'digital_assistant'],
  ['digital_assistant', 'digital_assistant'],
  ['welfare assistant', 'welfare_assistant'],
  ['welfare_assistant', 'welfare_assistant'],
  ['agriculture assistant', 'agriculture_assistant'],
  ['agriculture_assistant', 'agriculture_assistant'],
  ['animal husbandry assistant', 'animal_husbandry_assistant'],
  ['animal_husbandry_assistant', 'animal_husbandry_assistant'],
  ['village surveyor', 'village_surveyor'],
  ['village_surveyor', 'village_surveyor'],
]);

export function normalizeRoleKey(role) {
  if (!role) return null;
  const cleaned = String(role).trim().toLowerCase().replace(/-/g, '_');
  return ROLE_ALIASES.get(cleaned) || (ROLE_DEFINITIONS[cleaned] ? cleaned : null);
}

export function getRoleDefinition(role) {
  const key = normalizeRoleKey(role);
  return key ? ROLE_DEFINITIONS[key] : null;
}

/**
 * Checks whether an employee is authorized for a target District / Mandal / Village / Department / Category.
 */
export function authorizeEmployeeTarget(employee, target = {}) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef) {
    return { allowed: false, reason: 'Unrecognized employee role.' };
  }

  if (String(employee?.status || '').toLowerCase() !== 'active') {
    return { allowed: false, reason: 'Employee account is inactive.' };
  }

  if (String(employee?.officeStatus || 'posted').toLowerCase() === 'relieved') {
    return {
      allowed: false,
      reason:
        'Employee is currently relieved from their previous office. Add to a new office using the 9-digit Employee ID before uploading or editing.',
    };
  }

  const { districtId, mandalId, villageId, department, category, scopeLevel } = target;
  const requestedScope = String(scopeLevel || 'village').toLowerCase();

  // Higher / State administration (CM, Deputy CM, Statewide announcements) requires Super Admin
  if ((requestedScope === 'state' || requestedScope === 'higher_admin') && roleDef.scopeLevel !== 'state') {
    return {
      allowed: false,
      reason: 'Statewide / Higher Administration (CM, Deputy CM, State announcements) is restricted to Super Admin.',
    };
  }
  if (requestedScope === 'constituency' && !['state', 'district'].includes(roleDef.scopeLevel)) {
    return {
      allowed: false,
      reason: 'Constituency administration requires District Manager or Super Admin access.',
    };
  }
  if (requestedScope === 'district' && !['state', 'district'].includes(roleDef.scopeLevel)) {
    return {
      allowed: false,
      reason: 'District-level administration requires District Manager or Super Admin access.',
    };
  }
  if (requestedScope === 'mandal' && !['state', 'district', 'mandal'].includes(roleDef.scopeLevel)) {
    return {
      allowed: false,
      reason: 'Mandal-level administration requires Mandal Manager, District Manager, or Super Admin access.',
    };
  }

  // Location scope check
  if (roleDef.scopeLevel === 'district') {
    if (!employee.districtId) {
      return { allowed: false, reason: 'Employee district scope is not configured.' };
    }
    if (districtId && districtId !== employee.districtId) {
      return {
        allowed: false,
        reason: `District Manager can only access district "${employee.districtId}".`,
      };
    }
  } else if (roleDef.scopeLevel === 'mandal') {
    if (!employee.districtId || !employee.mandalId) {
      return { allowed: false, reason: 'Employee mandal scope is not configured.' };
    }
    if (districtId && districtId !== employee.districtId) {
      return { allowed: false, reason: 'Target district is outside your authorized scope.' };
    }
    if (mandalId && mandalId !== employee.mandalId) {
      return {
        allowed: false,
        reason: `Mandal Manager can only access mandal "${employee.mandalId}".`,
      };
    }
  } else if (roleDef.scopeLevel === 'village') {
    const allowedVillage = employee.villageId || employee.panchayatId;
    if (!employee.districtId || !employee.mandalId || !allowedVillage) {
      return { allowed: false, reason: 'Employee village/panchayat scope is not configured.' };
    }
    if (districtId && districtId !== employee.districtId) {
      return { allowed: false, reason: 'Target district is outside your authorized village scope.' };
    }
    if (mandalId && mandalId !== employee.mandalId) {
      return { allowed: false, reason: 'Target mandal is outside your authorized village scope.' };
    }
    if (villageId && villageId !== allowedVillage) {
      return {
        allowed: false,
        reason: `Access restricted to your assigned village/panchayat ("${allowedVillage}").`,
      };
    }
  }

  // Category check
  if (category && !roleDef.allowedCategories.includes(category)) {
    return {
      allowed: false,
      reason: `Role "${roleDef.label}" is not permitted to manage "${category}" files.`,
    };
  }

  // Department check for specialized assistants
  if (department && Array.isArray(roleDef.allowedDepartments)) {
    const empDept = employee.department ? [employee.department] : [];
    const permitted = new Set([...roleDef.allowedDepartments, ...empDept].map((d) => d.toLowerCase()));
    if (!permitted.has(String(department).toLowerCase())) {
      return {
        allowed: false,
        reason: `Role "${roleDef.label}" cannot manage files under department "${department}".`,
      };
    }
  }

  return { allowed: true, roleDef };
}
