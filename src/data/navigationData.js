/**
 * Navigation and Public Portal content configuration for Mana Ooru – Andhra Pradesh.
 */

export const ANNOUNCEMENT_SAMPLES = [
  {
    id: 'ap-welcome-notice',
    badge: 'Notice',
    type: 'info',
    text: 'Welcome to Mana Ooru – Andhra Pradesh Citizen Information Portal. Explore village services, government departments, and citizen updates.',
    linkLabel: 'View Notifications',
    to: '/public/notifications',
  },
];

export const PUBLIC_NAV_LINKS = [
  { id: 'home', label: 'Home', to: '/public' },
  { id: 'explore', label: 'Explore', to: '/public/explore' },
  { id: 'about', label: 'About Us', to: '/public/about' },
  { id: 'departments', label: 'Departments', to: '/public/departments' },
  { id: 'notifications', label: 'Notifications', to: '/public/notifications' },
  { id: 'contact', label: 'Contact Us', to: '/public/contact' },
];

export const PORTAL_FEATURES = [
  {
    id: 'village-information',
    title: 'Village Information',
    description:
      'Access structured profiles for Andhra Pradesh villages, wards, demographics, local history, and community directory details.',
    iconName: 'MapPin',
    category: 'Local Profile',
  },
  {
    id: 'panchayat-details',
    title: 'Panchayat Details',
    description:
      'View Gram Panchayat office information, ward structure, public meeting schedules, and civic contacts.',
    iconName: 'Landmark',
    category: 'Governance',
  },
  {
    id: 'schools-education',
    title: 'Schools & Education',
    description:
      'Discover government and local schools, anganwadi centers, libraries, and educational resources nearby.',
    iconName: 'GraduationCap',
    category: 'Education',
  },
  {
    id: 'public-infrastructure',
    title: 'Public Infrastructure',
    description:
      'Check details about roads, drinking water supply, street lighting, primary health centers, and community halls.',
    iconName: 'Building2',
    category: 'Infrastructure',
  },
  {
    id: 'agriculture-horticulture',
    title: 'Agriculture & Horticulture',
    description:
      'Find crop advisory links, Rythu Bharosa Kendra info, irrigation channels, and seasonal farming resources.',
    iconName: 'Sprout',
    category: 'Agriculture',
  },
  {
    id: 'animal-husbandry',
    title: 'Animal Husbandry',
    description:
      'Locate veterinary dispensaries, livestock support programs, dairy cooperative info, and vaccination camps.',
    iconName: 'HeartHandshake',
    category: 'Livestock',
  },
  {
    id: 'government-departments',
    title: 'Government Departments',
    description:
      'One-stop directory connecting citizens to Revenue, Welfare, Electricity, Health, and Citizen Service portals.',
    iconName: 'Network',
    category: 'Departments',
  },
  {
    id: 'notifications-tenders',
    title: 'Notifications & Tenders',
    description:
      'Stay updated with Gram Sabha notices, public welfare circulars, local work tenders, and emergency alerts.',
    iconName: 'BellRing',
    category: 'Updates',
  },
];

export const FOOTER_QUICK_LINKS = [
  { label: 'Home', to: '/public' },
  { label: 'Explore Your Village', to: '/public/explore' },
  { label: 'About Us', to: '/public/about' },
  { label: 'Portal Features', to: '/public#features' },
  { label: 'Employee Portal', to: '/employee' },
];

export const FOOTER_PUBLIC_INFO_LINKS = [
  { label: 'Citizen Services', to: '/public/services' },
  { label: 'Government Schemes', to: '/public/schemes' },
  { label: 'Public Grievances', to: '/public/grievances' },
  { label: 'Announcements', to: '/public/announcements' },
  { label: 'News & Events', to: '/public/news-events' },
  { label: 'Government Departments', to: '/public/departments' },
  { label: 'Notifications & Tenders', to: '/public/notifications' },
  { label: 'Contact Us', to: '/public/contact' },
];
