import {
  ArrowRightLeft,
  Award,
  BarChart3,
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  Database,
  FileBadge2,
  FileCheck2,
  FilePlus2,
  FolderUp,
  Globe,
  GraduationCap,
  HardDrive,
  HeartPulse,
  Images,
  Landmark,
  Map as MapIcon,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Newspaper,
  PlusCircle,
  Settings,
  ShieldCheck,
  Sprout,
  UserCheck,
  UserCog,
  Users,
  XCircle,
} from 'lucide-react';

const SCOPE_RANK = { state: 4, district: 3, mandal: 2, village: 1 };

export function getSectionHubConfig(tabId, employee) {
  const roleKey = employee?.role;
  const roleDef = employee?.roleDef;
  const scopeLevel = roleDef?.scopeLevel || 'village';
  const userRank = SCOPE_RANK[scopeLevel] || 1;

  if (tabId === 'web_management') {
    const scopeSummary =
      scopeLevel === 'state'
        ? 'Manage Homepage Configuration (Image Carousel, Scrolling Ribbon & Overview, Page-Wise Content), Village Gallery & Facilities across Andhra Pradesh.'
        : scopeLevel === 'district'
          ? 'Manage District Homepage Configuration (Image Carousel, Scrolling Ribbon & Overview, Page-Wise Content) flowing to all Villages in your District, plus Mandal & Village portals.'
          : scopeLevel === 'mandal'
            ? 'Manage Mandal Homepage Configuration (Image Carousel, Scrolling Ribbon & Overview, Page-Wise Content) flowing to all Villages in your Mandal, plus Village portals.'
            : 'Manage your Gram Panchayat Homepage Configuration (Image Carousel, Scrolling Ribbon & Overview, Page-Wise Content), Village Gallery & Contacts.';

    return {
      title: 'Web Management — Homepage Configuration & Village Gallery',
      subtitle: scopeSummary,
      icon: Globe,
      cards: [
        {
          key: 'wm_homepage_config',
          title: 'Homepage Configuration',
          description:
            'Unified workspace for Image Carousel, Scrolling Ribbon & Overview, and Page-Wise Content.',
          icon: Globe,
          badge: 'Carousel • Ticker • Pages',
          props: { initialSection: 'homepage_config' },
        },
        {
          key: 'wm_village_gallery',
          title: 'Village Photo Gallery',
          description:
            'Upload & manage local Village Gallery photos (shown in Village Gallery & Homepage Carousel).',
          icon: Images,
          badge: 'Village Gallery',
          props: { initialSection: 'village_gallery' },
        },
        {
          key: 'wm_facilities_contacts',
          title: 'Village Facilities & Contacts',
          description:
            'Add or remove published Village Facilities, Public Office Contact cards, and helpdesk details.',
          icon: Building2,
          badge: 'Village Data',
          props: { initialSection: 'facilities_contacts' },
        },
      ],
    };
  }

  if (tabId === 'certificates') {
    if (roleKey === 'computer_operator') {
      return {
        title: 'Certificates — Computer Operator Desk',
        subtitle:
          'Pick up citizen service requests, enter official certificate application data under Issue Certificates, track approvals, and download Secretary-issued PDFs.',
        icon: FileBadge2,
        cards: [
          {
            key: 'service_requests',
            title: 'Citizen Service Requests',
            description:
              'View public service requests raised by citizens and open the pre-filled certificate application form.',
            icon: BellRing,
            badge: 'Public Requests',
            props: { initialSubView: 'service_requests' },
          },
          {
            key: 'issue_certificates_form',
            title: 'Issue Certificates — Application Form',
            description:
              'Enter full applicant details, category particulars, upload supporting documents, and send to Verifier.',
            icon: FilePlus2,
            badge: 'Enter Application',
            props: { initialSubView: 'apply_form' },
          },
          {
            key: 'submitted_queue',
            title: 'Submitted Applications Status',
            description: 'Track applications currently with Verifier Level-1 or Panchayat Secretary.',
            icon: Clock,
            badge: 'Tracking',
            props: { initialSubView: 'queue', initialStatusFilter: 'All' },
          },
          {
            key: 'issued_download',
            title: 'Download Issued Certificates',
            description:
              'Preview and download official PDF certificates approved and issued by Panchayat Secretary.',
            icon: Award,
            badge: 'Download PDF',
            props: { initialSubView: 'queue', initialStatusFilter: 'certificate_issued' },
          },
        ],
      };
    }

    if (roleKey === 'verifier') {
      return {
        title: 'Certificates — Verifier Level-1 Desk',
        subtitle:
          'Enter certificate applications under Issue Certificates, verify & approve submitted applications for Secretary review, and download issued PDFs.',
        icon: FileBadge2,
        cards: [
          {
            key: 'service_requests',
            title: 'Citizen Service Requests',
            description:
              'Inspect service requests from the public portal and convert them into official applications.',
            icon: BellRing,
            badge: 'Public Requests',
            props: { initialSubView: 'service_requests' },
          },
          {
            key: 'issue_certificates_form',
            title: 'Issue Certificates — Application Form',
            description:
              'Enter applicant particulars and supporting documents for a new certificate application.',
            icon: FilePlus2,
            badge: 'Enter Application',
            props: { initialSubView: 'apply_form' },
          },
          {
            key: 'pending_verifier',
            title: 'Pending Verification (Level-1 Queue)',
            description:
              'Verify applicant documents and forward approved checks to Panchayat Secretary login.',
            icon: ShieldCheck,
            badge: 'Verify & Forward',
            props: { initialSubView: 'queue', initialStatusFilter: 'pending_verifier' },
          },
          {
            key: 'issued_download',
            title: 'Download Issued Certificates',
            description:
              'Preview and download Secretary-approved PDF certificates for your Gram Panchayat.',
            icon: CheckCircle2,
            badge: 'Download PDF',
            props: { initialSubView: 'queue', initialStatusFilter: 'certificate_issued' },
          },
        ],
      };
    }

    if (roleKey === 'secretary') {
      return {
        title: 'Certificates — Panchayat Secretary',
        subtitle: 'Final approval authority for Level-1 verified applications and certificate issuance/download.',
        icon: FileBadge2,
        cards: [
          {
            key: 'verified_pending_secretary',
            title: 'Verified Applications Awaiting Approval',
            description: 'Review Level-1 verified applications and approve or reject with remarks.',
            icon: FileCheck2,
            badge: 'Action Required',
            props: { initialSubView: 'queue', initialStatusFilter: 'verified_pending_secretary' },
          },
          {
            key: 'approved',
            title: 'Approved — Issue Certificate PDF',
            description: 'Generate official PDF with QR verification code and upload to Google Drive.',
            icon: Award,
            badge: 'Ready to Issue',
            props: { initialSubView: 'queue', initialStatusFilter: 'approved' },
          },
          {
            key: 'certificate_issued',
            title: 'Download Issued Certificates',
            description: 'Preview, download, and audit certificates issued by Panchayat Secretary.',
            icon: CheckCircle2,
            badge: 'Download PDF',
            props: { initialSubView: 'queue', initialStatusFilter: 'certificate_issued' },
          },
          {
            key: 'rejected',
            title: 'Rejected Applications',
            description: 'View applications rejected by Panchayat Secretary with recorded reasons.',
            icon: XCircle,
            badge: 'Rejected',
            props: { initialSubView: 'queue', initialStatusFilter: 'rejected' },
          },
        ],
      };
    }

    return {
      title: 'Certificates Configuration (Super Admin)',
      subtitle: 'Configure dynamic certificate categories, eligibility rules, and statewide issuance settings.',
      icon: FileBadge2,
      cards: [
        {
          key: 'types',
          title: 'Certificate Categories & Forms',
          description: 'Add, update, or toggle certificate types, required documents, and processing days.',
          icon: Award,
          badge: 'Configuration',
          props: { initialAdminTab: 'types' },
        },
        {
          key: 'settings',
          title: 'Issuance & Disclaimer Settings',
          description: 'Configure Gram Panchayat issuing authority prefix and PDF statutory disclaimers.',
          icon: Settings,
          badge: 'Settings',
          props: { initialAdminTab: 'settings' },
        },
        {
          key: 'overview',
          title: 'Statewide Certificate Overview',
          description: 'Read-only monitoring of certificate application volumes across Andhra Pradesh.',
          icon: FileCheck2,
          badge: 'Monitoring',
          props: { initialAdminTab: 'overview' },
        },
      ],
    };
  }

  if (tabId === 'verification') {
    return {
      title: 'Verifications & Approvals Queue',
      subtitle: 'Choose a pending queue category to review certificates or resolve citizen complaints.',
      icon: CheckSquare,
      cards: [
        {
          key: 'certificate',
          title: 'Pending Certificate Approvals',
          description: 'View all pending certificate approvals assigned to your role & Panchayat.',
          icon: FileBadge2,
          badge: 'Certificates',
          props: { initialKindFilter: 'certificate' },
        },
        {
          key: 'complaint',
          title: 'Pending Citizen Complaints',
          description: 'Inspect citizen grievances (`grievance-details`), verify, resolve, or reject.',
          icon: MessageSquareWarning,
          badge: 'Complaints',
          props: { initialKindFilter: 'complaint' },
        },
        {
          key: 'All',
          title: 'All Pending Approvals & Complaints',
          description: 'Combined real-time queue of pending certificate tasks and complaints.',
          icon: CheckSquare,
          badge: 'Combined Queue',
          props: { initialKindFilter: 'All' },
        },
      ],
    };
  }

  if (tabId === 'mapping') {
    return {
      title: 'Location & Constituency Mapping',
      subtitle: 'Select the administrative hierarchy or constituency boundary level you want to view and edit.',
      icon: MapIcon,
      cards: [
        {
          key: 'geo_district',
          title: 'Districts Master',
          description: 'View, add, and update Andhra Pradesh districts in English & Telugu.',
          icon: Landmark,
          badge: 'geography_metadata',
          props: { initialTab: 'geography', initialGeoLevel: 'district' },
        },
        {
          key: 'geo_mandal',
          title: 'Mandals Mapping',
          description: 'Explore and map Mandals under their respective Districts.',
          icon: Building2,
          badge: 'geography_metadata',
          props: { initialTab: 'geography', initialGeoLevel: 'mandal' },
        },
        {
          key: 'geo_village',
          title: 'Villages & Gram Panchayats',
          description: 'Add and manage Villages/Panchayats displayed across Public & Employee portals.',
          icon: MapPin,
          badge: 'geography_metadata',
          props: { initialTab: 'geography', initialGeoLevel: 'village' },
        },
        {
          key: 'constituencies',
          title: 'Assembly & Parliamentary Constituencies',
          description: 'Map Assembly & Parliamentary boundaries to Districts, Mandals, and Villages.',
          icon: MapIcon,
          badge: 'Constituencies',
          props: { initialTab: 'constituencies', initialGeoLevel: 'village' },
        },
      ],
    };
  }

  if (tabId === 'announcements_news') {
    return {
      title: 'Announcements & News Management',
      subtitle: 'Choose whether to manage public announcements or village/district news articles.',
      icon: BellRing,
      cards: [
        {
          key: 'ann_manage',
          title: 'Manage Announcements',
          description: 'View, edit, attach PDFs/photos, or publish public notices and circulars.',
          icon: Megaphone,
          badge: 'Announcements',
          props: { moduleType: 'announcements', initialOpenCreate: false },
        },
        {
          key: 'ann_create',
          title: 'Create New Announcement',
          description: 'Compose and publish a new official announcement directly.',
          icon: PlusCircle,
          badge: 'New Notice',
          props: { moduleType: 'announcements', initialOpenCreate: true },
        },
        {
          key: 'news_manage',
          title: 'Manage News Articles',
          description: 'Edit, verify, or publish village development news updates.',
          icon: Newspaper,
          badge: 'News',
          props: { moduleType: 'news', initialOpenCreate: false },
        },
        {
          key: 'news_create',
          title: 'Create News Article',
          description: 'Publish a new development news story with Drive photo attachments.',
          icon: PlusCircle,
          badge: 'New Story',
          props: { moduleType: 'news', initialOpenCreate: true },
        },
      ],
    };
  }

  if (tabId === 'events') {
    return {
      title: 'Events Management',
      subtitle: 'Manage Gram Sabha meetings, health camps, awareness drives, and public events.',
      icon: CalendarDays,
      cards: [
        {
          key: 'evt_manage',
          title: 'All Events & Programmes',
          description: 'Browse, edit, upload event photos, and manage scheduled events.',
          icon: CalendarDays,
          badge: 'All Events',
          props: { moduleType: 'events', initialStatusFilter: 'All', initialOpenCreate: false },
        },
        {
          key: 'evt_create',
          title: 'Create New Event',
          description: 'Add a new Gram Sabha, health camp, or public programme.',
          icon: PlusCircle,
          badge: 'New Event',
          props: { moduleType: 'events', initialStatusFilter: 'All', initialOpenCreate: true },
        },
        {
          key: 'evt_published',
          title: 'Published Public Events',
          description: 'Review events currently live on the Mana Ooru Public Portal.',
          icon: CheckCircle2,
          badge: 'Published',
          props: { moduleType: 'events', initialStatusFilter: 'published', initialOpenCreate: false },
        },
      ],
    };
  }

  if (tabId === 'admin') {
    const allCards = [
      {
        key: 'state',
        minRank: 4,
        title: 'Higher Administration (CM & Deputy CM)',
        description: 'Update Chief Minister & Deputy Chief Minister details and official portraits.',
        icon: Landmark,
        badge: 'Statewide',
        props: { initialLevel: 'state' },
      },
      {
        key: 'constituency',
        minRank: 3,
        title: 'Constituency Representatives (MLA & MP)',
        description: 'Manage Assembly & Parliamentary Constituency elected representatives.',
        icon: UserCheck,
        badge: 'Constituency',
        props: { initialLevel: 'constituency' },
      },
      {
        key: 'district',
        minRank: 3,
        title: 'District Administration',
        description: 'Manage Collector, Joint Collector, and District Panchayat Officials.',
        icon: Building2,
        badge: 'District',
        props: { initialLevel: 'district' },
      },
      {
        key: 'mandal',
        minRank: 2,
        title: 'Mandal Administration',
        description: 'Manage MPDO, Tahsildar, and Mandal-level administrative officers.',
        icon: Building2,
        badge: 'Mandal',
        props: { initialLevel: 'mandal' },
      },
      {
        key: 'village',
        minRank: 1,
        title: 'Village & Gram Panchayat Administration',
        description: 'Manage Sarpanch, Panchayat Secretary, and Village Secretariat leadership.',
        icon: MapPin,
        badge: 'Village',
        props: { initialLevel: 'village' },
      },
    ];

    return {
      title: 'Administration Management',
      subtitle: 'Select the administrative tier to add, update, or remove leadership profiles.',
      icon: Landmark,
      cards: allCards.filter((c) => userRank >= c.minRank),
    };
  }

  if (tabId === 'modules') {
    const allowedDepts = roleDef?.allowedDepartments;
    const deptSet = Array.isArray(allowedDepts) && allowedDepts.length > 0
      ? new Set([...allowedDepts, ...(employee?.department ? [employee.department] : [])].map((d) => d.toLowerCase()))
      : null;

    const moduleCards = [
      { key: 'panchayat_info', title: 'Panchayat Profiles & Details', dept: 'Panchayat', icon: Building2, description: 'Edit office address, contacts, and overview profile for Gram Panchayats.' },
      { key: 'citizen_services', title: 'Citizen Services Directory', dept: 'General', icon: FileCheck2, description: 'Manage listed Secretariat services, required docs, and portal instructions.' },
      { key: 'government_schemes', title: 'Government Schemes', dept: 'Welfare', icon: Award, description: 'Publish AP & Central schemes, benefits, eligibility, and application links.' },
      { key: 'grievances_info', title: 'Public Grievance Channels', dept: 'Panchayat', icon: MessageSquareWarning, description: 'Update PGRS Meekosam, CPGRAMS, and Secretariat grievance desks.' },
      { key: 'infrastructure', title: 'Development & Infrastructure', dept: 'Infrastructure', icon: Landmark, description: 'Record roads, community halls, street lights, and village civic works.' },
      { key: 'education', title: 'Schools & Education', dept: 'Education', icon: GraduationCap, description: 'Update local schools, Anganwadis, and public educational centres.' },
      { key: 'health', title: 'Health & Sanitation', dept: 'Health', icon: HeartPulse, description: 'Manage PHCs, Sub-Centres, sanitation drives, and Village Clinics.' },
      { key: 'agriculture', title: 'Agriculture & Crops', dept: 'Agriculture', icon: Sprout, description: 'Publish Rythu Bharosa Kendra advisories and crop updates.' },
      { key: 'animal_husbandry', title: 'Animal Husbandry & Veterinary', dept: 'Animal Husbandry', icon: ShieldCheck, description: 'Update veterinary clinics, livestock camps, and fodder updates.' },
      { key: 'welfare', title: 'Welfare Programmes', dept: 'Welfare', icon: Users, description: 'Manage village welfare beneficiary drives and pension assistance details.' },
    ]
      .filter((m) => !deptSet || deptSet.has(m.dept.toLowerCase()) || m.key === 'government_schemes')
      .map((m) => ({
        key: m.key,
        title: m.title,
        description: m.description,
        icon: m.icon,
        badge: m.dept,
        props: { initialModule: m.key },
      }));

    return {
      title: 'Citizen & Village Data Modules',
      subtitle: 'Pick a village data category below to view existing records or add/edit entries.',
      icon: Database,
      cards: moduleCards,
    };
  }

  if (tabId === 'employees') {
    return {
      title: 'Employees & Transfers',
      subtitle: 'Manage staff directory, 9-digit Employee ID registration, relieving, and inter-office transfers.',
      icon: Users,
      cards: [
        {
          key: 'directory',
          title: 'Employee Directory & Registration',
          description: 'Search active/inactive staff, assign 9-digit Employee IDs, or create new accounts.',
          icon: Users,
          badge: 'Directory',
          props: {},
        },
        {
          key: 'transfer',
          title: 'Relieve & Transfer (by 9-digit ID)',
          description: 'Look up an officer by their 9-digit ID, relieve from old office, or post to a new village.',
          icon: ArrowRightLeft,
          badge: 'Transfers',
          props: {},
        },
      ],
    };
  }

  if (tabId === 'reports') {
    return {
      title: 'Reports & Analytics Export',
      subtitle: 'Select an analytics view or exportable administrative report within your scope.',
      icon: BarChart3,
      cards: [
        {
          key: 'panchayat',
          title: 'Panchayat / Village Report',
          description: 'Analytics and exportable CSV / Printable PDF summary at Gram Panchayat level.',
          icon: BarChart3,
          badge: 'Village',
          props: { initialReportType: 'panchayat' },
        },
        ...(userRank >= 3
          ? [
              {
                key: 'district',
                title: 'District Overview Report',
                description: 'District-wide Mandals, Villages, Staff & Certificate analytics.',
                icon: Landmark,
                badge: 'District',
                props: { initialReportType: 'district' },
              },
            ]
          : []),
        {
          key: 'verification',
          title: 'Verification & Published Trends',
          description: 'Charts showing verification throughput and monthly publication trends.',
          icon: CheckCircle2,
          badge: 'Analytics',
          props: { initialReportType: 'verification' },
        },
      ],
    };
  }

  if (tabId === 'files') {
    return {
      title: 'Data Storage & Google Drive Files',
      subtitle: 'Inspect permanent Drive connection, upload village files, or manage stored folders.',
      icon: HardDrive,
      cards: [
        {
          key: 'drive_all',
          title: 'Google Drive Storage & Uploader',
          description: 'Check Drive connection status, upload documents/images, and manage stored records.',
          icon: FolderUp,
          badge: 'Drive Manager',
          props: {},
        },
      ],
    };
  }

  if (tabId === 'profile') {
    return {
      title: 'Profile Settings',
      subtitle: 'Review your official employee assignment, 9-digit ID, and update profile preferences.',
      icon: UserCog,
      cards: [
        {
          key: 'profile_edit',
          title: 'My Official Profile & Settings',
          description: 'View role, Panchayat jurisdiction, and update editable personal details.',
          icon: UserCog,
          badge: 'Account',
          props: {},
        },
      ],
    };
  }

  return null;
}
