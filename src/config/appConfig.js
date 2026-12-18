/**
 * Central application configuration for Mana Ooru (Andhra Pradesh Public Portal).
 */

export const appConfig = {
  brand: {
    title: 'Mana Ooru',
    subtitle: 'Andhra Pradesh',
    publicPortalName: 'Mana Ooru',
    tagline: 'One Platform. Every Village. Every Citizen.',
    taglineTe: 'అన్ని సేవలు • ఒకే చోట',
  },
  region: {
    stateName: 'Andhra Pradesh',
    stateCode: 'AP',
    country: 'India',
    badgeText: 'Andhra Pradesh',
    shortBadgeText: 'Andhra Pradesh – AP',
    locationHierarchyLabel: 'Andhra Pradesh → District → Mandal → Village / Town / City',
  },
  routes: {
    root: '/',
    publicBase: '/public',
    publicHome: '/public/home',
    publicExplore: '/public/explore',
    publicAbout: '/public/about',
    publicDepartments: '/public/departments',
    publicNotifications: '/public/notifications',
    publicContact: '/public/contact',
    employeeReservedBase: '/employee',
  },
  languages: [
    { code: 'en', label: 'English', nativeLabel: 'English' },
    { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  ],
  contactPlaceholder: {
    email: 'support@manaooru-ap.example.org (To Be Updated)',
    helpline: 'Citizen Helpline: 1800-XXX-XXXX (To Be Updated)',
    address: 'Citizen Information Desk, Andhra Pradesh (Address To Be Updated)',
    hours: 'Mon – Sat, 9:30 AM – 5:30 PM',
  },
  legal: {
    copyrightYear: new Date().getFullYear(),
    disclaimer:
      'Mana Ooru is an Andhra Pradesh citizen information portal designed to organize village profiles, public facilities, and department directory links in one accessible place.',
  },
};

export default appConfig;
