/**
 * Shared frontend constants matching backend RBAC, categories, and file validation rules.
 */

export const DRIVE_CATEGORIES = [
  'Images',
  'Documents',
  'Certificates',
  'Reports',
  'Other',
];

export const DEPARTMENT_OPTIONS = [
  'General',
  'Panchayat',
  'Welfare',
  'Agriculture',
  'Horticulture',
  'Animal Husbandry',
  'Survey & Revenue',
  'Education',
  'Health',
  'Infrastructure',
];

export const ALL_EMPLOYEE_ROLES = [
  { key: 'super_admin', label: 'Super Admin', rank: 4, scope: 'State (Andhra Pradesh)' },
  { key: 'district_manager', label: 'District Manager', rank: 3, scope: 'Assigned District' },
  { key: 'mandal_manager', label: 'Mandal Manager', rank: 2, scope: 'Assigned Mandal' },
  { key: 'secretary', label: 'Secretary', rank: 1, scope: 'Assigned Village / Panchayat' },
  { key: 'verifier', label: 'Verifier', rank: 1, scope: 'Assigned Village / Verification' },
  { key: 'computer_operator', label: 'Computer Operator', rank: 1, scope: 'Assigned Village' },
  { key: 'digital_assistant', label: 'Digital Assistant', rank: 1, scope: 'Assigned Village' },
  { key: 'welfare_assistant', label: 'Welfare Assistant', rank: 1, scope: 'Assigned Village (Welfare)' },
  { key: 'agriculture_assistant', label: 'Agriculture Assistant', rank: 1, scope: 'Assigned Village (Agriculture)' },
  {
    key: 'animal_husbandry_assistant',
    label: 'Animal Husbandry Assistant',
    rank: 1,
    scope: 'Assigned Village (Animal Husbandry)',
  },
  { key: 'village_surveyor', label: 'Village Surveyor', rank: 1, scope: 'Assigned Village (Survey & Revenue)' },
];

export const WORKFLOW_BADGES = {
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  submitted: { label: 'Submitted', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  verified: { label: 'Verified', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  approved: { label: 'Approved', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  published: { label: 'Published', className: 'bg-emerald-50 text-[#166534] border-emerald-200' },
  returned: { label: 'Needs Correction', className: 'bg-orange-50 text-orange-800 border-orange-200' },
  rejected: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
};

export const ROLE_DASHBOARD_META = {
  super_admin: {
    title: 'State Command Dashboard',
    subtitle: 'Full Andhra Pradesh administrative, verification, employee, and reporting oversight.',
    highlights: ['All 28 Districts', 'Employee Management', 'Higher Admin & Approvals'],
  },
  district_manager: {
    title: 'District Administration Dashboard',
    subtitle: 'District-wide mandal oversight, staff management, approvals, and reports.',
    highlights: ['District Overview', 'Constituencies & Mandals', 'District Reports'],
  },
  mandal_manager: {
    title: 'Mandal Administration Dashboard',
    subtitle: 'Mandal office coordination, Panchayat statistics, verification, and staff transfers.',
    highlights: ['Mandal Overview', 'Panchayat Monitoring', 'Mandal Reports'],
  },
  secretary: {
    title: 'Gram Panchayat Secretary Dashboard',
    subtitle: 'Panchayat governance, village staff, services, public information, and notices.',
    highlights: ['Panchayat Administration', 'Village Records', 'Approvals & Publishing'],
  },
  verifier: {
    title: 'Verification Officer Dashboard',
    subtitle: 'Review submitted records, inspect supporting Drive documents, verify, or return.',
    highlights: ['Pending Submissions', 'Document Review', 'Verification History'],
  },
  computer_operator: {
    title: 'Computer Operator Workspace',
    subtitle: 'Data entry across citizen services, notices, village profiles, and Drive uploads.',
    highlights: ['Authorized Data Entry', 'Document Uploads', 'Submission Status'],
  },
  digital_assistant: {
    title: 'Digital Assistant Service Desk',
    subtitle: 'Digital citizen services, scheme updates, grievance channels, and document portals.',
    highlights: ['Citizen Services', 'Scheme Portals', 'Digital Records'],
  },
  welfare_assistant: {
    title: 'Welfare Assistant Dashboard',
    subtitle: 'Welfare schemes, beneficiary updates, welfare announcements, and reports.',
    highlights: ['Welfare Programmes', 'Govt Schemes', 'Welfare Reporting'],
  },
  agriculture_assistant: {
    title: 'Agriculture Assistant Dashboard',
    subtitle: 'Crop advisories, RBK agriculture programmes, horticulture schemes, and alerts.',
    highlights: ['Agriculture Schemes', 'Crop Information', 'Farm Advisories'],
  },
  animal_husbandry_assistant: {
    title: 'Animal Husbandry Dashboard',
    subtitle: 'Livestock programmes, veterinary camp notices, and animal husbandry updates.',
    highlights: ['Livestock Programmes', 'Veterinary Services', 'Livestock Alerts'],
  },
  village_surveyor: {
    title: 'Village Surveyor Dashboard',
    subtitle: 'Village survey assets, infrastructure development, roads, and revenue records.',
    highlights: ['Survey & Assets', 'Infrastructure Records', 'Village Development'],
  },
};

export const MAX_CLIENT_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_CLIENT_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt',
];

export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateClientSelectedFile(file, category) {
  if (!file) return 'Missing file.';
  const extMatch = file.name?.toLowerCase().match(/\.[a-z0-9]+$/);
  const ext = extMatch ? extMatch[0] : '';

  if (!ALLOWED_CLIENT_EXTENSIONS.includes(ext)) {
    return `Unsupported extension "${ext || 'unknown'}". Allowed: ${ALLOWED_CLIENT_EXTENSIONS.join(', ')}.`;
  }
  if (category === 'Images' && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return 'Images category only accepts JPEG, PNG, or WebP files.';
  }
  if (file.size <= 0) return 'File is empty.';
  if (file.size > MAX_CLIENT_FILE_SIZE_BYTES) {
    return 'File exceeds maximum 10 MB upload limit.';
  }
  return null;
}
