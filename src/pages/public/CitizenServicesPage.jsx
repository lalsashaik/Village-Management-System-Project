import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FilePlus2,
  FileText,
  Flag,
  Info,
  Lock,
  MessageSquareHeart,
  MessageSquareWarning,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { CompactSearchFilterBar } from '../../components/common/CompactSearchFilterBar';
import { CategoryFilterButton } from '../../components/common/CategoryFilterButton';
import { PortalContextBanner } from '../../components/services/PortalContextBanner';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import { getPublicDepartments, getPublicServices } from '../../services/citizenServicesService';
import {
  CERTIFICATE_STATUS_META,
  buildCitizenAcknowledgementDownloadUrl,
  fetchPublicCertificateCatalog,
  submitCitizenAppointment,
  submitCitizenFeedback,
  submitPublicComplaint,
  submitPublicServiceRequest,
  trackCitizenApplication,
  verifyPublicCertificateNumber,
} from '../../services/certificateApiService';
import {
  buildPublicAdAckPdfUrl,
  submitPublicAdvertisementApplication,
} from '../../services/advertisementApiService';
import { canUseApiBackend } from '../../services/employeeRtdbFallback';
import {
  FALLBACK_NOC_CERTIFICATE,
  isNocCertificateItem,
} from '../../services/publicCitizenRtdbFallback';
import {
  openAdvertisementAckPrint,
  openGenericCitizenAckPrint,
} from '../../utils/citizenReceiptPrint';
import {
  AdvertisementFormFields,
  INITIAL_AD_DIRTY_TE,
  INITIAL_AD_FORM,
  useAdBilingualTranslation,
} from '../../components/services/AdvertisementFormFields';
import { TrackApplicationView } from '../../components/services/TrackApplicationView';

const SERVICE_TABS = [
  {
    id: 'service_request',
    label: 'Service Request',
    description: 'Browse certificates & citizen services, apply online, and download acknowledgement receipts.',
    icon: FilePlus2,
  },
  {
    id: 'advertisement_permission',
    label: 'Advertisement Display Permission',
    description: 'Apply for cloth, bio-degradable, or other banner display permission in Panchayat main centers.',
    icon: Flag,
  },
  {
    id: 'track',
    label: 'Track Application',
    description: 'Check real-time verification and approval status using your application reference number.',
    icon: Search,
  },
  {
    id: 'complaint',
    label: 'Register Complaint',
    description: 'Submit village civic grievances and track complaint resolution status online.',
    icon: MessageSquareWarning,
  },
  {
    id: 'verify',
    label: 'Verify Certificate QR',
    description: 'Verify authenticity of issued Gram Panchayat certificates using certificate number or QR.',
    icon: QrCode,
  },
  {
    id: 'appointment',
    label: 'Book an Appointment',
    description: 'Schedule an office meeting with Panchayat officials or Secretariat functionaries.',
    icon: CalendarCheck2,
  },
  {
    id: 'feedback',
    label: 'Feedback Submission',
    description: 'Share citizen feedback and service experience ratings for your Gram Panchayat.',
    icon: MessageSquareHeart,
  },
  {
    id: 'departmental',
    label: 'Departmental Services',
    description: 'Explore verified Andhra Pradesh & Central Government departmental service portals.',
    icon: Building2,
  },
];

const AP_DEPARTMENTAL_DIRECTORY = [
  {
    id: 'dept_ap_state',
    name: 'Andhra Pradesh State Portal (AP.gov.in)',
    category: 'State Gateway',
    description: 'Official master portal of Government of Andhra Pradesh linking all state departments, G.O.s, and public services.',
    services: ['All AP Department Portals', 'Government Orders & Releases', 'Official State Notifications'],
    portalUrl: 'https://www.ap.gov.in/',
  },
  {
    id: 'dept_ap_seva',
    name: 'AP Seva Portal (GSWS)',
    category: 'Citizen Delivery',
    description: 'Official Andhra Pradesh single-window portal for citizen services and Grama/Ward Secretariat applications.',
    services: ['Citizen Service Applications', 'Application Tracking & Receipts', 'Integrated Sachivalayam Services'],
    portalUrl: 'https://apseva.ap.gov.in/',
  },
  {
    id: 'dept_sgsw',
    name: 'Swarna Gramam Swarna Wardu (SGSW / GSWS)',
    category: 'Citizen Delivery',
    description: 'Current Village & Ward Secretariat citizen service delivery, volunteer & secretariat management portal.',
    services: ['Residence, Birth & Death Verification', 'Rice Card & Pension Desks', 'Secretariat Citizen Services'],
    portalUrl: 'https://sgsw.ap.gov.in/GSWS/Home/Main',
  },
  {
    id: 'dept_swarnapanchayat',
    name: 'Swarna Panchayat Portal (APCFSS)',
    category: 'Local Governance',
    description: 'Online Gram Panchayat house tax, tap connections, trade licences, and civic receipts across AP.',
    services: ['House Tax Online Payment', 'Private Tap Connection & Water Tax', 'Trade Licence & Receipts'],
    portalUrl: 'https://swarnapanchayat.apcfss.in/',
  },
  {
    id: 'dept_samarthpanchayat',
    name: 'Samarth Panchayat & eGramSwaraj',
    category: 'Local Governance',
    description: 'National & state Gram Panchayat planning, own-source tax revenue, works, and Gram Sabha reporting.',
    services: ['GPDP Plan & Works Status', 'Panchayat Tax & Receipts', 'Gram Sabha Asset Reporting'],
    portalUrl: 'https://samarthpanchayat.gov.in/',
  },
  {
    id: 'dept_cdma',
    name: 'Municipal Administration (CDMA AP)',
    category: 'Local Governance',
    description: 'Commissioner & Director of Municipal Administration for AP Nagar Panchayats, Municipalities & Corporations.',
    services: ['Property & Vacant Land Tax', 'Municipal Water Tap Services', 'Trade Licence & Birth/Death'],
    portalUrl: 'https://cdma.ap.gov.in/',
  },
  {
    id: 'dept_districts',
    name: 'AP All 28 Districts Portal (S3WaaS)',
    category: 'State Gateway',
    description: 'Official directory connecting every Andhra Pradesh District Administration website and local notices.',
    services: ['District Collectorate Portals', 'District Public Notices & Tenders', 'Local Helpdesk Directories'],
    portalUrl: 'https://andhrapradesh.s3waas.gov.in/',
  },
  {
    id: 'dept_apepdcl',
    name: 'APEPDCL (Eastern Power Distribution Co.)',
    category: 'Electricity & Utilities',
    description: 'Eastern Power Distribution Company of AP Ltd. consumer billing, e-bill view, new connections & rooftop solar.',
    services: ['Electricity Bill Payment & History', 'New Service & Load Change Request', 'Online Solar & Consumer Desk'],
    portalUrl: 'https://www.apeasternpower.com/home',
  },
  {
    id: 'dept_apspdcl',
    name: 'APSPDCL (Southern Power Distribution Co.)',
    category: 'Electricity & Utilities',
    description: 'Southern Power Distribution Company of Andhra Pradesh consumer billing & power supply services.',
    services: ['Online Electricity Bill Payment', 'Domestic & Agriculture Connections', 'Consumer Complaint Status'],
    portalUrl: 'https://www.apspdcl.in/',
  },
  {
    id: 'dept_apcpdcl',
    name: 'APCPDCL (Central Power Distribution Corp.)',
    category: 'Electricity & Utilities',
    description: 'Central Power Distribution Corporation of Andhra Pradesh consumer services & utility billing.',
    services: ['Bill Payment & Consumption History', 'Name Transfer & New Meter', 'Outage Alerts & Helpdesk'],
    portalUrl: 'https://www.apcpdcl.in/',
  },
  {
    id: 'dept_voters',
    name: 'Voters Service Portal (ECI)',
    category: 'Electoral & Identity',
    description: 'Official Election Commission of India portal for voter registration, corrections, and e-EPIC download.',
    services: ['New Voter Registration (Form 6)', 'Correction / Shifting (Form 8)', 'Download e-EPIC & Search Electoral Roll'],
    portalUrl: 'https://voters.eci.gov.in/',
  },
  {
    id: 'dept_meeseva',
    name: 'MeeSeva Andhra Pradesh Citizen Portal',
    category: 'Statutory Certificates',
    description: 'Official AP MeeSeva portal for Income, Caste, Residence, Birth/Death, and Revenue citizen certificates.',
    services: ['Integrated Caste & Income', 'Birth & Death Certified Extracts', 'Certificate Status & Verification'],
    portalUrl: 'https://onlineap.meeseva.gov.in/CitizenPortal/UserInterface/Citizen/Home.aspx',
  },
  {
    id: 'dept_digilocker',
    name: 'DigiLocker (Document Wallet)',
    category: 'Statutory Certificates',
    description: 'National digital wallet for authentic issued certificates, Aadhaar, PAN, Driving Licence & mark sheets.',
    services: ['Issued Digital Certificates', 'Vehicle RC & Driving Licence', 'Academic Marksheets & IDs'],
    portalUrl: 'https://www.digilocker.gov.in/',
  },
  {
    id: 'dept_revenue',
    name: 'Revenue & MeeBhoomi Land Records',
    category: 'Revenue & Land',
    description: 'Public access to Adangal, 1-B extracts, village maps, and mutation status across AP.',
    services: ['Adangal / Pahani Copy', 'ROR 1-B Khata Details', 'FMB Village Map & Aadhaar Linking'],
    portalUrl: 'https://meebhoomi.ap.gov.in/',
  },
  {
    id: 'dept_igrs',
    name: 'Registration & Stamps (IGRS AP)',
    category: 'Revenue & Land',
    description: 'Inspector General of Registration & Stamps Andhra Pradesh for property EC & market value checks.',
    services: ['Encumbrance Certificate (EC)', 'Property Market Value Search', 'Certified Document Copies'],
    portalUrl: 'https://registration.ap.gov.in/igrs',
  },
  {
    id: 'dept_pensions',
    name: 'NTR Bharosa Social Security Pensions',
    category: 'Welfare & Pensions',
    description: 'Andhra Pradesh Social Security Pensions portal for beneficiary lookup and monthly pension status.',
    services: ['Pensioner Sanction & Status', 'Monthly Disbursement Tracking', 'Secretariat Pensioner List'],
    portalUrl: 'https://sspensions.ap.gov.in/',
  },
  {
    id: 'dept_serp',
    name: 'SERP AP (Rural Poverty & SHG Women)',
    category: 'Welfare & Pensions',
    description: 'Society for Elimination of Rural Poverty managing DWCRA Self-Help Groups, Stree Nidhi & livelihood schemes.',
    services: ['SHG & Stree Nidhi Info', 'Rural Livelihood Programmes', 'Welfare & Pension Coordination'],
    portalUrl: 'https://serp.ap.gov.in/',
  },
  {
    id: 'dept_housing',
    name: 'AP State Housing Corporation',
    category: 'Welfare & Pensions',
    description: 'Official portal for Andhra Pradesh rural & urban beneficiary housing sanctions, stages, and payments.',
    services: ['Beneficiary Housing Status', 'Layout & House Stage Geo-Tag', 'Sanction & Bill Release Info'],
    portalUrl: 'https://housing.ap.gov.in/',
  },
  {
    id: 'dept_aepds',
    name: 'AePDS & Ration Card Services (AP)',
    category: 'Food & Welfare',
    description: 'Andhra Pradesh Aadhaar Enabled Public Distribution System for Ration Card & Fair Price Shop transactions.',
    services: ['Rice Card / Ration Card Details', 'Fair Price Shop Stock & Sales', 'Member e-KYC Status Check'],
    portalUrl: 'https://aepos.ap.gov.in/',
  },
  {
    id: 'dept_annadata',
    name: 'Annadata Sukhibhava (AP Farmer Portal)',
    category: 'Agriculture & Allied',
    description: 'Official AP farmer financial assistance portal integrating PM-KISAN & state farmer input support.',
    services: ['Beneficiary & e-KYC Check', 'Installment Payment Status', 'Farmer Land & Grievance Desk'],
    portalUrl: 'https://annadathasukhibhava.ap.gov.in/',
  },
  {
    id: 'dept_agri',
    name: 'Karshak & Rythu Bharosa Kendra',
    category: 'Agriculture & Allied',
    description: 'Farmer support, crop insurance (e-Crop), soil health, and seed distribution.',
    services: ['e-Crop Booking Status', 'Input Subsidy & Fertilizer Stock', 'Crop Advisory Alerts'],
    portalUrl: 'https://karshak.ap.gov.in/',
  },
  {
    id: 'dept_health',
    name: 'Health & Dr. NTR Health Sciences',
    category: 'Health & Welfare',
    description: 'Andhra Pradesh health department portal, medical education & public healthcare updates.',
    services: ['Medical & Health Notices', 'Health Institutions Directory', 'Public Health Information'],
    portalUrl: 'https://drntr.uhsap.in/',
  },
  {
    id: 'dept_jnanabhumi',
    name: 'JnanaBhumi (AP Scholarships & Education)',
    category: 'Education',
    description: 'Official AP higher education & post-matric student scholarship application, renewal, and fee status portal.',
    services: ['Post-Matric Scholarship Apply', 'Student Fee Reimbursement Status', 'College & Course Registration'],
    portalUrl: 'https://jnanabhumi.ap.gov.in/',
  },
  {
    id: 'dept_education',
    name: 'School Education Department (CSE AP)',
    category: 'Education',
    description: 'Commissionerate of School Education Andhra Pradesh for school directory, admissions & student schemes.',
    services: ['Government School Directory', 'Admissions & Student Welfare', 'Academic Calendar & Circulars'],
    portalUrl: 'https://cse.ap.gov.in/',
  },
  {
    id: 'dept_msme',
    name: 'AP MSME ONE (Self-Employment & Industries)',
    category: 'Employment & Business',
    description: 'Andhra Pradesh MSME facilitation portal for village entrepreneurs, business registrations, and incentives.',
    services: ['MSME & Udyam Support', 'Entrepreneur Incentive Info', 'District Industry Single Window'],
    portalUrl: 'https://apmsmeone.ap.gov.in/',
  },
  {
    id: 'dept_aptransport',
    name: 'AP Transport Department (RTA)',
    category: 'Transport & Safety',
    description: 'Andhra Pradesh Transport Department portal for RTA slot booking, permits & road tax payments.',
    services: ['RTA Slot Booking & Tests', 'Vehicle Tax & Permit Services', 'Licence Renewal Information'],
    portalUrl: 'https://www.aptransport.org/',
  },
  {
    id: 'dept_parivahan',
    name: 'Parivahan Sewa (MoRTH)',
    category: 'Transport & Safety',
    description: 'National transport portal for Driving Licence (Sarathi) and Vehicle Registration (Vahan) services.',
    services: ['Driving Licence & Learner Apply', 'Vehicle Registration (RC) Status', 'Fitness & NOC Services'],
    portalUrl: 'https://parivahan.gov.in/',
  },
  {
    id: 'dept_echallan',
    name: 'NextGen e-Challan (Traffic Fines)',
    category: 'Transport & Safety',
    description: 'Official Ministry of Road Transport portal to check and pay pending traffic e-challans online.',
    services: ['Check Pending e-Challan', 'Online Fine Payment', 'Download Payment Receipt'],
    portalUrl: 'https://echallan.parivahan.gov.in/',
  },
  {
    id: 'dept_apsrtc',
    name: 'APSRTC Online Bus Services',
    category: 'Transport & Safety',
    description: 'Andhra Pradesh State Road Transport Corporation official portal for bus tickets, passes, and timings.',
    services: ['Online Bus Ticket Booking', 'Student & Commuter Bus Passes', 'Live Route & Tracking Info'],
    portalUrl: 'https://www.apsrtconline.in/',
  },
  {
    id: 'dept_police',
    name: 'Digital Police Citizen Portal (CCTNS)',
    category: 'Transport & Safety',
    description: 'National CCTNS citizen police portal connecting Andhra Pradesh Police verification & public safety tools.',
    services: ['Lost / Stolen Article Info', 'Verification & Citizen Advisories', 'Missing Persons Lookup'],
    portalUrl: 'https://digitalpolice.gov.in/',
  },
  {
    id: 'dept_pgrs',
    name: 'Public Grievance Redressal System (PGRS AP)',
    category: 'Grievances',
    description: 'Official Andhra Pradesh Public Grievance Redressal System to lodge and track state grievances online.',
    services: ['Register State Grievance', 'Track Petition by ID / Aadhaar', 'Collectorate & Dept Escalation'],
    portalUrl: 'https://pgrs.ap.gov.in/',
  },
];

const RECENT_TRACK_KEY = 'vms_citizen_recent_service_requests';

function saveRecentTrackRef(entry) {
  try {
    const existing = JSON.parse(window.localStorage.getItem(RECENT_TRACK_KEY) || '[]');
    const next = [entry, ...existing.filter((x) => x.referenceNumber !== entry.referenceNumber)].slice(0, 6);
    window.localStorage.setItem(RECENT_TRACK_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [entry];
  }
}

export function CitizenServicesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ctx = useOptionalPanchayatContext();
  const requestFormRef = useRef(null);

  const initialTab = searchParams.get('tab') || (searchParams.get('verify') ? 'verify' : null);
  const initialVerify = searchParams.get('verify') || '';

  const [activeTab, setActiveTab] = useState(
    SERVICE_TABS.some((t) => t.id === initialTab) ? initialTab : null
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab') || (searchParams.get('verify') ? 'verify' : null);
    const paramItem = searchParams.get('item') || '';
    const validTab = SERVICE_TABS.some((t) => t.id === paramTab) ? paramTab : null;
    setActiveTab(validTab);
    if (validTab === 'service_request' && paramItem) {
      setSelectedServiceId(paramItem);
      setSrFormOpen(true);
    } else {
      setSrFormOpen(false);
      if (!paramItem) {
        setSrReceipt(null);
      }
    }
  }, [searchParams]);

  const selectServiceTab = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    next.delete('item');
    if (!tabId) {
      next.delete('tab');
      next.delete('verify');
    } else {
      next.set('tab', tabId);
    }
    setSearchParams(next);
  };

  const openServiceRequestForm = (itemId) => {
    setSelectedServiceId(itemId);
    setSrReceipt(null);
    setSrError(null);
    setSrFormOpen(true);
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'service_request');
    next.set('item', itemId);
    setSearchParams(next);
    setTimeout(() => {
      requestFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleSingleBack = () => {
    const hasHistory = typeof window !== 'undefined' && (window.history.state?.idx || 0) > 0;
    if (activeTab === 'service_request' && (srFormOpen || srReceipt)) {
      setSrReceipt(null);
      setSrError(null);
      setSrFormOpen(false);
      if (searchParams.get('item') && hasHistory) {
        navigate(-1);
        return;
      }
      const next = new URLSearchParams(searchParams);
      next.delete('item');
      next.set('tab', 'service_request');
      setSearchParams(next);
      return;
    }
    if ((searchParams.get('tab') || searchParams.get('verify')) && hasHistory) {
      navigate(-1);
      return;
    }
    selectServiceTab(null);
  };

  // Dynamic Firebase catalogs (Certificates + Public Services + Departments)
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [certTypes, setCertTypes] = useState([]);
  const [publicServices, setPublicServices] = useState([]);
  const [firebaseDepartments, setFirebaseDepartments] = useState([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [deptSearch, setDeptSearch] = useState('');
  const [deptCategory, setDeptCategory] = useState('All');

  // Shared AP Locations state (auto-synced with Panchayat route context when active)
  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [panchayats, setPanchayats] = useState([]);
  const [locSelection, setLocSelection] = useState({
    districtId: '',
    mandalId: '',
    panchayatId: '',
  });

  // 1. Service Request State (cards first; form opens only on "Fill Service Request")
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [srFormOpen, setSrFormOpen] = useState(false);
  const [srForm, setSrForm] = useState({
    fullName: '',
    guardianRelation: '',
    guardianName: '',
    aadhaarNumber: '',
    mobileNumber: '',
    email: '',
    ward: '',
    address: '',
    notes: '',
  });
  const [srBusy, setSrBusy] = useState(false);
  const [srError, setSrError] = useState(null);
  const [srReceipt, setSrReceipt] = useState(null);

  // 2. Track Application State
  const [trackRef, setTrackRef] = useState('');
  const [trackMobile, setTrackMobile] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState(null);
  const [trackedData, setTrackedData] = useState(null);
  const [recentRefs, setRecentRefs] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem(RECENT_TRACK_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // 3. Register Complaint State (NO preselected options; Aadhaar & Guardian compulsory)
  const [cmpForm, setCmpForm] = useState({
    fullName: '',
    guardianRelation: '',
    guardianName: '',
    aadhaarNumber: '',
    mobileNumber: '',
    email: '',
    doorNumber: '',
    address: '',
    complaintType: '',
    incidentDate: new Date().toISOString().slice(0, 10),
    description: '',
  });
  const [cmpBusy, setCmpBusy] = useState(false);
  const [cmpError, setCmpError] = useState(null);
  const [cmpReceipt, setCmpReceipt] = useState(null);

  // 4. Verify Certificate QR State
  const [verifyNumber, setVerifyNumber] = useState(initialVerify);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState(null);

  // 5. Book Appointment State (NO auto-selected options)
  const [aptForm, setAptForm] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    aadhaarNumber: '',
    officialRole: '',
    preferredDate: '',
    timeSlot: '',
    purpose: '',
  });
  const [aptBusy, setAptBusy] = useState(false);
  const [aptError, setAptError] = useState(null);
  const [aptReceipt, setAptReceipt] = useState(null);

  // 6. Feedback Submission State (NO auto-selected category)
  const [fbForm, setFbForm] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    category: '',
    rating: 5,
    comments: '',
  });
  const [fbBusy, setFbBusy] = useState(false);
  const [fbError, setFbError] = useState(null);
  const [fbReceipt, setFbReceipt] = useState(null);

  // 7. Advertisement Display Permission State (Cloth / Bio-degradable / Other banners in main centers)
  const [adForm, setAdForm] = useState(INITIAL_AD_FORM);
  const [adDirtyTe, setAdDirtyTe] = useState(INITIAL_AD_DIRTY_TE);
  const [adBusy, setAdBusy] = useState(false);
  const [adError, setAdError] = useState(null);
  const [adReceipt, setAdReceipt] = useState(null);

  useAdBilingualTranslation(adForm, setAdForm, adDirtyTe);

  const loadAllCatalogs = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setCatalogLoading(true);
      try {
        const [certRes, svcRes, deptRes] = await Promise.all([
          fetchPublicCertificateCatalog().catch(() => ({ types: [], services: [] })),
          getPublicServices(ctx.panchayat?.panchayatId || null).catch(() => ({ items: [] })),
          getPublicDepartments().catch(() => ({ items: [] })),
        ]);

        const cTypes = certRes.types || [];
        const pServices = svcRes.items?.length > 0 ? svcRes.items : certRes.services || [];
        setCertTypes(cTypes);
        setPublicServices(pServices);
        setFirebaseDepartments(deptRes.items || []);
      } finally {
        if (!silent) setCatalogLoading(false);
      }
    },
    [ctx.panchayat?.panchayatId]
  );

  useEffect(() => {
    loadAllCatalogs({ silent: false });
    getDistricts()
      .then((res) => setDistricts(res.items || []))
      .catch(() => setDistricts([]));
  }, [loadAllCatalogs]);

  useRealtimeSync(
    () => [
      query(ref(database, 'publicServices'), orderByChild('visibility'), equalTo('public')),
      query(ref(database, 'departments'), orderByChild('visibility'), equalTo('public')),
      ref(database, 'certificateManagement/certificateTypes'),
      ref(database, 'certificateManagement/certificateSettings'),
    ],
    () => loadAllCatalogs({ silent: true }),
    [ctx.panchayat?.panchayatId]
  );

  useEffect(() => {
    if (ctx.district?.districtId && ctx.mandal?.mandalId && ctx.panchayat?.panchayatId) {
      setLocSelection({
        districtId: ctx.district.districtId,
        mandalId: ctx.mandal.mandalId,
        panchayatId: ctx.panchayat.panchayatId,
      });
    }
  }, [ctx.district?.districtId, ctx.mandal?.mandalId, ctx.panchayat?.panchayatId]);

  useEffect(() => {
    if (!locSelection.districtId) {
      setMandals([]);
      return;
    }
    getMandalsByDistrict(locSelection.districtId)
      .then((res) => setMandals(res.items || []))
      .catch(() => setMandals([]));
  }, [locSelection.districtId]);

  useEffect(() => {
    if (!locSelection.districtId || !locSelection.mandalId) {
      setPanchayats([]);
      return;
    }
    getPanchayatsByMandal(locSelection.districtId, locSelection.mandalId)
      .then((res) => setPanchayats(res.items || []))
      .catch(() => setPanchayats([]));
  }, [locSelection.districtId, locSelection.mandalId]);

  const handleVerifyCertificate = useCallback(async (certNo) => {
    const clean = String(certNo || '').trim();
    if (!clean) return;
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const res = await verifyPublicCertificateNumber(clean);
      setVerifyResult(res);
    } catch (err) {
      setVerifyError(err.message || 'Certificate verification failed.');
    } finally {
      setVerifyBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initialVerify) {
      setActiveTab('verify');
      handleVerifyCertificate(initialVerify);
    }
  }, [initialVerify, handleVerifyCertificate]);

  // Combined Certificates & Services list for Service Request tab (ONLY NOC active)
  const unifiedCatalogItems = useMemo(() => {
    const toList = (val) => {
      if (Array.isArray(val)) return val.map((x) => String(x || '').trim()).filter(Boolean);
      if (typeof val === 'string') return val.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      return [];
    };

    const rawCombined = [
      ...certTypes.map((c) => ({
        id: c.typeId,
        kind: 'Certificate',
        name: c.name,
        category: c.category,
        description: c.description,
        eligibility: toList(c.eligibility),
        requiredDocuments: toList(c.requiredDocuments),
        processingDays: c.processingDays || 7,
      })),
      ...publicServices.map((s) => ({
        id: s.serviceId || s.recordId,
        kind: 'Service',
        name: s.serviceName || s.title || s.name,
        category: s.category || 'Citizen Service',
        description: s.description,
        eligibility: toList(s.eligibility),
        requiredDocuments: toList(s.requiredDocuments),
        processingDays: 7,
      })),
    ];

    if (!rawCombined.some((item) => isNocCertificateItem(item))) {
      rawCombined.unshift({
        id: FALLBACK_NOC_CERTIFICATE.typeId,
        kind: 'Certificate',
        name: FALLBACK_NOC_CERTIFICATE.name,
        category: FALLBACK_NOC_CERTIFICATE.category,
        description: FALLBACK_NOC_CERTIFICATE.description,
        eligibility: FALLBACK_NOC_CERTIFICATE.eligibility,
        requiredDocuments: FALLBACK_NOC_CERTIFICATE.requiredDocuments,
        processingDays: FALLBACK_NOC_CERTIFICATE.processingDays,
      });
    }

    const withActive = rawCombined
      .map((item) => ({
        ...item,
        isActive: isNocCertificateItem(item),
      }))
      .sort((a, b) => Number(b.isActive) - Number(a.isActive));

    const q = catalogSearch.trim().toLowerCase();
    if (!q) return withActive;
    return withActive.filter((item) =>
      `${item.name} ${item.category} ${item.description} ${item.kind}`.toLowerCase().includes(q)
    );
  }, [certTypes, publicServices, catalogSearch]);

  const combinedDepartments = useMemo(() => {
    const fbNormalized = firebaseDepartments.map((d) => ({
      id: d.departmentId || d.id || d.name,
      name: d.name || d.title,
      category: d.category || 'Government Department',
      description: d.description || 'Official department services directory record.',
      services: Array.isArray(d.services) ? d.services : [],
      portalUrl: d.websiteUrl || d.officialUrl || d.url || null,
    }));
    const merged = [...fbNormalized, ...AP_DEPARTMENTAL_DIRECTORY];
    const q = deptSearch.trim().toLowerCase();
    return merged.filter((d) => {
      if (deptCategory !== 'All' && d.category !== deptCategory) return false;
      if (!q) return true;
      return `${d.name} ${d.category} ${d.description} ${(d.services || []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [firebaseDepartments, deptSearch, deptCategory]);

  const deptCategories = useMemo(() => {
    const set = new Set(['All']);
    [...firebaseDepartments, ...AP_DEPARTMENTAL_DIRECTORY].forEach(
      (d) => d.category && set.add(d.category)
    );
    return Array.from(set);
  }, [firebaseDepartments]);

  const isLocationLocked = Boolean(
    ctx.hasRouteContext && ctx.district?.districtId && ctx.mandal?.mandalId && ctx.panchayat?.panchayatId
  );

  const renderLocationSelectors = () => {
    if (isLocationLocked) {
      return (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#166534]">
              <Lock className="h-3.5 w-3.5" /> Selected Village Jurisdiction (Fixed){' '}
              <span className="font-telugu">/ ఎంచుకున్న గ్రామ పంచాయతీ</span>
            </span>
            <span className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#14532D]">
              Read-Only
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                District <span className="font-telugu">/ జిల్లా</span>
              </span>
              <span className="font-bold text-[#1E293B]">{ctx.district?.districtName || 'Selected District'}</span>
              {ctx.district?.districtNameTe ? (
                <span className="font-telugu mt-0.5 block text-[11px] font-bold text-[#166534]">
                  {ctx.district.districtNameTe} జిల్లా
                </span>
              ) : null}
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                Mandal <span className="font-telugu">/ మండలం</span>
              </span>
              <span className="font-bold text-[#1E293B]">{ctx.mandal?.mandalName || 'Selected Mandal'}</span>
              {ctx.mandal?.mandalNameTe ? (
                <span className="font-telugu mt-0.5 block text-[11px] font-bold text-[#166534]">
                  {ctx.mandal.mandalNameTe} మండలం
                </span>
              ) : null}
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                Gram Panchayat <span className="font-telugu">/ గ్రామ పంచాయతీ</span>
              </span>
              <span className="font-bold text-[#1E293B]">{ctx.panchayat?.panchayatName || 'Selected Village'}</span>
              {(ctx.profile?.nameTe || ctx.panchayat?.panchayatNameTe) ? (
                <span className="font-telugu mt-0.5 block text-[11px] font-bold text-[#166534]">
                  {ctx.profile?.nameTe || ctx.panchayat?.panchayatNameTe} గ్రామం
                </span>
              ) : null}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-bold text-[#334155]">
            District <span className="font-telugu text-[#166534]">/ జిల్లా</span> *
          </label>
          <select
            required
            value={locSelection.districtId}
            onChange={(e) =>
              setLocSelection({ districtId: e.target.value, mandalId: '', panchayatId: '' })
            }
            className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="">-- Select / ఎంచుకోండి --</option>
            {districts.map((d) => (
              <option key={d.districtId} value={d.districtId}>
                {d.districtName}{d.districtNameTe ? ` (${d.districtNameTe})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-[#334155]">
            Mandal <span className="font-telugu text-[#166534]">/ మండలం</span> *
          </label>
          <select
            required
            disabled={!locSelection.districtId}
            value={locSelection.mandalId}
            onChange={(e) =>
              setLocSelection((s) => ({ ...s, mandalId: e.target.value, panchayatId: '' }))
            }
            className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium disabled:bg-slate-100"
          >
            <option value="">-- Select / ఎంచుకోండి --</option>
            {mandals.map((m) => (
              <option key={m.mandalId} value={m.mandalId}>
                {m.mandalName}{m.mandalNameTe ? ` (${m.mandalNameTe})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-[#334155]">
            Gram Panchayat <span className="font-telugu text-[#166534]">/ గ్రామ పంచాయతీ</span> *
          </label>
          <select
            required
            disabled={!locSelection.mandalId}
            value={locSelection.panchayatId}
            onChange={(e) => setLocSelection((s) => ({ ...s, panchayatId: e.target.value }))}
            className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium disabled:bg-slate-100"
          >
            <option value="">-- Select / ఎంచుకోండి --</option>
            {panchayats.map((p) => (
              <option key={p.panchayatId} value={p.panchayatId}>
                {p.panchayatName}{p.panchayatNameTe ? ` (${p.panchayatNameTe})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  // Form handlers
  const handleRaiseServiceRequest = async (e) => {
    e.preventDefault();
    setSrError(null);
    setSrBusy(true);
    try {
      const receipt = await submitPublicServiceRequest({
        certificateTypeId: selectedServiceId,
        ...srForm,
        ...locSelection,
      });
      setSrReceipt(receipt);
      const updated = saveRecentTrackRef({
        referenceNumber: receipt.serviceRequestNumber,
        label: receipt.certificateType?.name,
      });
      setRecentRefs(updated);
      setTrackRef(receipt.serviceRequestNumber);
      setTrackMobile(srForm.mobileNumber);
    } catch (err) {
      setSrError(err.message || 'Unable to submit service request.');
    } finally {
      setSrBusy(false);
    }
  };

  const handleTrackSubmit = async (e) => {
    e?.preventDefault();
    setTrackBusy(true);
    setTrackError(null);
    try {
      const res = await trackCitizenApplication(trackRef, trackMobile);
      setTrackedData(res);
    } catch (err) {
      setTrackedData(null);
      setTrackError(err.message || 'Unable to find matching application or request.');
    } finally {
      setTrackBusy(false);
    }
  };

  const handleRegisterComplaint = async (e) => {
    e.preventDefault();
    setCmpError(null);
    setCmpBusy(true);
    try {
      const receipt = await submitPublicComplaint({
        ...cmpForm,
        ...locSelection,
      });
      setCmpReceipt(receipt);
      const updated = saveRecentTrackRef({
        referenceNumber: receipt.applicationNumber,
        label: `Complaint: ${receipt.complaintType}`,
      });
      setRecentRefs(updated);
      setTrackRef(receipt.applicationNumber);
      setTrackMobile(cmpForm.mobileNumber);
    } catch (err) {
      setCmpError(err.message || 'Unable to register complaint.');
    } finally {
      setCmpBusy(false);
    }
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    setAptError(null);
    setAptBusy(true);
    try {
      const receipt = await submitCitizenAppointment({
        ...aptForm,
        ...locSelection,
      });
      setAptReceipt(receipt);
      const updated = saveRecentTrackRef({
        referenceNumber: receipt.appointmentNumber,
        label: `Appointment: ${receipt.officialRole}`,
      });
      setRecentRefs(updated);
      setTrackRef(receipt.appointmentNumber);
      setTrackMobile(aptForm.mobileNumber);
    } catch (err) {
      setAptError(err.message || 'Unable to book appointment.');
    } finally {
      setAptBusy(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setFbError(null);
    setFbBusy(true);
    try {
      const receipt = await submitCitizenFeedback({
        ...fbForm,
        ...locSelection,
      });
      setFbReceipt(receipt);
      const updated = saveRecentTrackRef({
        referenceNumber: receipt.feedbackNumber,
        label: `Feedback: ${receipt.category}`,
      });
      setRecentRefs(updated);
      setTrackRef(receipt.feedbackNumber);
      setTrackMobile(fbForm.mobileNumber);
      setFbForm((f) => ({ ...f, category: '', comments: '' }));
    } catch (err) {
      setFbError(err.message || 'Unable to submit feedback.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleSubmitAdvertisement = async (e) => {
    e.preventDefault();
    setAdError(null);
    setAdBusy(true);
    try {
      const receipt = await submitPublicAdvertisementApplication({
        ...adForm,
        ...locSelection,
      });
      setAdReceipt(receipt);
      const updated = saveRecentTrackRef({
        referenceNumber: receipt.referenceNumber,
        label: `Banner Permission: ${receipt.bannerDetails?.proposedLocation || ''}`,
      });
      setRecentRefs(updated);
      setTrackRef(receipt.referenceNumber);
      setTrackMobile(adForm.mobileNumber);
    } catch (err) {
      setAdError(err.message || 'Unable to submit Advertisement Display Permission application.');
    } finally {
      setAdBusy(false);
    }
  };

  const statusMeta = trackedData
    ? CERTIFICATE_STATUS_META[trackedData.applicationStatus] || CERTIFICATE_STATUS_META.service_requested
    : null;

  const mainBody = (
    <>
      {ctx.hasRouteContext && (
        <PortalContextBanner
          district={ctx.district}
          mandal={ctx.mandal}
          panchayat={ctx.panchayat}
          portalBackUrl={ctx.portalBaseUrl}
        />
      )}

      <PageHeader
        eyebrow="Mana Ooru • Unified Citizen Services Hub"
        title="Public Citizen Services Portal"
        description="Raise service requests for certificates & services, track applications, register complaints, verify certificates via QR, book appointments, submit feedback, and explore departmental portals."
      />

      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
          {!activeTab ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {SERVICE_TABS.map((tab) => {
                const IconComp = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => selectServiceTab(tab.id)}
                    className="vms-card-pro group flex flex-row items-center justify-between gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white/95 p-3.5 text-left shadow-2xs backdrop-blur-xs hover:border-[#166534]/45 sm:flex-col sm:items-stretch sm:justify-between sm:p-5 cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-3.5 sm:block">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100/70 text-[#166534] ring-1 ring-emerald-200/70 transition-all duration-200 group-hover:scale-105 group-hover:from-[#14532D] group-hover:to-[#166534] group-hover:text-white group-hover:ring-transparent">
                        <IconComp className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 sm:mt-4">
                        <h2 className="text-sm font-extrabold leading-snug text-[#1E293B] group-hover:text-[#166534] sm:text-lg">
                          {tab.label}
                        </h2>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#64748B] sm:mt-1.5 sm:line-clamp-none sm:text-xs">
                          {tab.description}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 sm:mt-5 sm:flex sm:items-center sm:justify-between sm:border-t sm:border-[#E2E8F0] sm:pt-3 text-xs font-bold text-[#166534]">
                      <span className="hidden sm:inline">Open Service</span>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white sm:h-auto sm:w-auto sm:bg-transparent sm:p-0 sm:group-hover:bg-transparent sm:group-hover:text-[#166534]">
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-3 border-b border-emerald-900/10 pb-3">
              <button
                type="button"
                onClick={handleSingleBack}
                aria-label="Back"
                title="Back"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#166534] hover:border-[#166534] hover:bg-emerald-50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <h2 className="text-lg font-extrabold text-[#1E293B] sm:text-xl">
                {activeTab === 'service_request' && srFormOpen
                  ? 'Citizen Service Request Form (NOC)'
                  : SERVICE_TABS.find((t) => t.id === activeTab)?.label}
              </h2>
            </div>
          )}

          {/* ================= 1. SERVICE REQUEST (CARDS FIRST -> CLICK "FILL SERVICE REQUEST" -> FORM + ACKNOWLEDGEMENT) ================= */}
          {activeTab === 'service_request' && (
            <div className="space-y-6">
              {!srFormOpen && !srReceipt ? (
                <>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-[#14532D] flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#166534]" />
                    <span>
                      <strong>Citizen Service Request Workflow:</strong> Currently only{' '}
                      <strong>Gram Panchayat NOC (No Objection Certificate)</strong> is active for online submission. Click{' '}
                      <strong>Fill Service Request</strong> on the active NOC card below to open the form.
                    </span>
                  </div>

                  {/* Catalog of Available Certificates & Services */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-extrabold text-[#1E293B]">
                        Available Certificates &amp; Citizen Services ({unifiedCatalogItems.length})
                      </h2>
                      <CompactSearchFilterBar
                        searchTerm={catalogSearch}
                        onSearchChange={setCatalogSearch}
                        searchPlaceholder="Search certificates or services..."
                      />
                    </div>

                    {catalogLoading ? (
                      <Loading label="Loading available certificates and services..." />
                    ) : unifiedCatalogItems.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-xs text-[#64748B]">
                        No active certificates or public services are currently listed in Firebase RTDB. Super Admin can activate categories under Certificates &rarr; Categories.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {unifiedCatalogItems.map((item) => (
                          <article
                            key={item.id}
                            className={`flex flex-col justify-between rounded-2xl border p-5 shadow-2xs transition-all ${
                              item.isActive
                                ? 'border-emerald-300 bg-white hover:border-[#166534] hover:shadow-md'
                                : 'border-[#E2E8F0] bg-slate-50/85 opacity-75'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                    item.isActive
                                      ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                                      : 'border-slate-200 bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {item.kind} &bull; {item.category}
                                </span>
                                {item.isActive ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-[#166534]">
                                    <Clock className="h-3 w-3 text-[#D97706]" /> Active &bull; ~{item.processingDays}d
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                    <Lock className="h-3 w-3" /> Inactive
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-2.5 text-sm font-extrabold text-[#1E293B]">
                                {item.name}
                              </h3>
                              <p className="mt-1 text-xs text-[#64748B]">{item.description}</p>
                              {item.requiredDocuments?.length > 0 && (
                                <div className="mt-3 text-[11px] text-[#475569]">
                                  <p className="font-bold text-[#334155]">Documents Required:</p>
                                  <ul className="mt-1 space-y-0.5">
                                    {item.requiredDocuments.slice(0, 3).map((d, i) => (
                                      <li key={i} className="flex items-start gap-1">
                                        <FileText className="mt-0.5 h-3 w-3 shrink-0 text-[#0B4EA2]" />
                                        <span>{d}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                            <div className="mt-4 border-t border-[#E2E8F0] pt-3">
                              {item.isActive ? (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  className="w-full"
                                  rightIcon={ArrowRight}
                                  onClick={() => openServiceRequestForm(item.id)}
                                >
                                  Fill Service Request
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="w-full opacity-60 cursor-not-allowed"
                                  leftIcon={Lock}
                                  disabled
                                >
                                  Currently Inactive
                                </Button>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div
                  ref={requestFormRef}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:p-8"
                >
                  {srReceipt ? (
                    <div className="mx-auto max-w-2xl space-y-5 py-4 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-[#166534]">
                        <CheckCircle2 className="h-7 w-7" />
                      </div>
                      <h3 className="text-xl font-extrabold text-[#1E293B]">
                        Service Request Submitted &amp; Acknowledgement Generated
                      </h3>
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-5 text-left text-xs space-y-2">
                        <p>
                          <strong>Application / Request Number:</strong>{' '}
                          <span className="font-mono text-base font-extrabold text-[#166534]">
                            {srReceipt.serviceRequestNumber}
                          </span>
                        </p>
                        <p>
                          <strong>Certificate / Service:</strong> {srReceipt.certificateType?.name}
                        </p>
                        <p>
                          <strong>Citizen &amp; Guardian:</strong> {srReceipt.citizenDetails?.fullName} (
                          {srReceipt.citizenDetails?.guardianRelation}: {srReceipt.citizenDetails?.guardianName})
                        </p>
                        <p>
                          <strong>Aadhaar (Masked):</strong> {srReceipt.citizenDetails?.aadhaarMasked || 'Verified'} &bull;{' '}
                          <strong>Mobile:</strong> {srReceipt.citizenDetails?.mobileNumber}
                        </p>
                        <p>
                          <strong>Jurisdiction:</strong> {srReceipt.panchayatDetails?.panchayatName},{' '}
                          {srReceipt.panchayatDetails?.mandalName}, {srReceipt.panchayatDetails?.districtName}
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-3">
                        {canUseApiBackend() ? (
                          <a
                            href={buildCitizenAcknowledgementDownloadUrl(
                              srReceipt.serviceRequestNumber,
                              srReceipt.citizenDetails?.mobileNumber || srForm.mobileNumber || trackMobile
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#14532D]"
                          >
                            <Download className="h-4 w-4" /> Download Acknowledgement Letter (PDF)
                          </a>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={Download}
                            onClick={() => openGenericCitizenAckPrint({ kind: 'NOC Service Request', receipt: srReceipt })}
                          >
                            Download / Print Acknowledgement
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" leftIcon={Printer} onClick={() => window.print()}>
                          Print
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={Search}
                          onClick={() => {
                            setSrReceipt(null);
                            setSrFormOpen(false);
                            selectServiceTab('track');
                            setTimeout(() => handleTrackSubmit(), 50);
                          }}
                        >
                          Track Request
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={handleSingleBack}
                        >
                          All Service Requests
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleRaiseServiceRequest} className="space-y-5">
                      <div className="border-b border-[#E2E8F0] pb-3">
                        <h3 className="text-lg font-extrabold text-[#1E293B]">
                          Citizen Service Request Form (NOC)
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Fields marked with * are compulsory (Aadhaar Number, Father / Husband / Guardian Name, Mobile Number, and Email ID).
                        </p>
                      </div>

                      {srError && (
                        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{srError}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                        <div className="md:col-span-2">
                          <label className="block font-bold text-[#334155]">
                            Selected Certificate / Service *
                          </label>
                          <select
                            required
                            value={selectedServiceId}
                            onChange={(e) => setSelectedServiceId(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium"
                          >
                            <option value="">-- Select --</option>
                            {unifiedCatalogItems.map((item) => (
                              <option key={item.id} value={item.id} disabled={!item.isActive}>
                                [{item.kind}] {item.name}{item.isActive ? '' : ' (Inactive)'}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-[#334155]">Citizen Full Name *</label>
                          <input
                            type="text"
                            required
                            value={srForm.fullName}
                            onChange={(e) => setSrForm((s) => ({ ...s, fullName: e.target.value }))}
                            placeholder="Full Name as per Aadhaar"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block font-bold text-[#334155]">Relation *</label>
                            <select
                              required
                              value={srForm.guardianRelation}
                              onChange={(e) => setSrForm((s) => ({ ...s, guardianRelation: e.target.value }))}
                              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-2 py-2.5 text-sm"
                            >
                              <option value="">-- Select --</option>
                              <option value="Father">Father</option>
                              <option value="Husband">Husband</option>
                              <option value="Mother">Mother</option>
                              <option value="Guardian">Guardian</option>
                              <option value="Spouse">Spouse</option>
                            </select>
                          </div>
                          <div className="col-span-2">
                            <label className="block font-bold text-[#334155]">
                              Father / Husband / Guardian Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={srForm.guardianName}
                              onChange={(e) => setSrForm((s) => ({ ...s, guardianName: e.target.value }))}
                              placeholder="Father / Husband / Guardian Full Name"
                              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-bold text-[#334155]">
                            Aadhaar Number (12 digits) *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={12}
                            pattern="[0-9]{12}"
                            value={srForm.aadhaarNumber}
                            onChange={(e) =>
                              setSrForm((s) => ({
                                ...s,
                                aadhaarNumber: e.target.value.replace(/\D/g, '').slice(0, 12),
                              }))
                            }
                            placeholder="12-digit Aadhaar Number (Compulsory)"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 font-mono text-sm"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-[#334155]">
                            Mobile Number (10 digits) *
                          </label>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            pattern="[6-9][0-9]{9}"
                            value={srForm.mobileNumber}
                            onChange={(e) =>
                              setSrForm((s) => ({
                                ...s,
                                mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                              }))
                            }
                            placeholder="10-digit Mobile Number (Compulsory)"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-[#334155]">Email ID *</label>
                          <input
                            type="email"
                            required
                            value={srForm.email}
                            onChange={(e) => setSrForm((s) => ({ ...s, email: e.target.value }))}
                            placeholder="yourname@example.com (Compulsory)"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-[#334155]">Ward / Habitation</label>
                          <input
                            type="text"
                            value={srForm.ward}
                            onChange={(e) => setSrForm((s) => ({ ...s, ward: e.target.value }))}
                            placeholder="e.g. Ward 2"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-bold text-[#334155]">Purpose / Notes</label>
                          <input
                            type="text"
                            value={srForm.notes}
                            onChange={(e) => setSrForm((s) => ({ ...s, notes: e.target.value }))}
                            placeholder="Brief purpose of request"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-bold text-[#334155]">Residential Address</label>
                          <textarea
                            rows={2}
                            value={srForm.address}
                            onChange={(e) => setSrForm((s) => ({ ...s, address: e.target.value }))}
                            placeholder="Door No., Street, Village"
                            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      {renderLocationSelectors()}

                      <div className="flex justify-end gap-3">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setSrFormOpen(false);
                            setSrError(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="lg" leftIcon={Send} disabled={srBusy}>
                          {srBusy ? 'Submitting...' : 'Submit Service Request'}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= ADVERTISEMENT DISPLAY PERMISSION ================= */}
          {activeTab === 'advertisement_permission' && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:p-8">
              {adReceipt ? (
                <div className="mx-auto max-w-2xl space-y-5 py-4 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-[#166534]">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h2 className="text-xl font-extrabold text-[#1E293B]">
                    Advertisement Display Permission Application Submitted
                  </h2>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-5 text-left text-xs space-y-1.5">
                    <p>
                      <strong>Application Reference Number:</strong>{' '}
                      <span className="font-mono text-base font-extrabold text-[#166534]">
                        {adReceipt.referenceNumber}
                      </span>
                    </p>
                    <p>
                      <strong>Applicant Category / <span className="font-telugu">దరఖాస్తు విభాగం</span>:</strong>{' '}
                      {adReceipt.applicantDetails?.applicantCategory === 'organization'
                        ? `Organization (${adReceipt.applicantDetails?.organizationName}) — Rep: ${adReceipt.applicantDetails?.applicantName}`
                        : `Individual — ${adReceipt.applicantDetails?.applicantName} (${adReceipt.applicantDetails?.guardianRelation || ''} ${adReceipt.applicantDetails?.guardianName || ''})`}{' '}
                      ({adReceipt.applicantDetails?.mobileNumber})
                    </p>
                    <p>
                      <strong>Banner Size &amp; Center:</strong> {adReceipt.bannerDetails?.widthFt}&times;
                      {adReceipt.bannerDetails?.heightFt} ft &times; {adReceipt.bannerDetails?.bannerCount}{' '}
                      ({adReceipt.bannerDetails?.totalAreaSqFt} Sq.Ft) at {adReceipt.bannerDetails?.proposedLocation}
                    </p>
                    <p>
                      <strong>Display Period:</strong> {adReceipt.bannerDetails?.fromDate} to{' '}
                      {adReceipt.bannerDetails?.toDate} ({adReceipt.bannerDetails?.totalDays} day(s))
                    </p>
                    <p>
                      <strong>Next Step / <span className="font-telugu">తదుపరి దశ</span>:</strong> Sent to <strong>Level-1 Verifier</strong> for banner tax fee collection &amp; site check, then routed to <strong>Panchayat Secretary</strong> to issue your GP Permission Slip.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    {canUseApiBackend() ? (
                      <a
                        href={buildPublicAdAckPdfUrl(
                          adReceipt.referenceNumber,
                          adReceipt.applicantDetails?.mobileNumber || adForm.mobileNumber || trackMobile
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#14532D]"
                      >
                        <Download className="h-4 w-4" /> Download Acknowledgement Letter (PDF)
                      </a>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={Download}
                        onClick={() => openAdvertisementAckPrint(adReceipt)}
                      >
                        Download / Print Acknowledgement
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" leftIcon={Printer} onClick={() => window.print()}>
                      Print
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={Search}
                      onClick={() => {
                        setActiveTab('track');
                        setAdReceipt(null);
                        setTimeout(() => handleTrackSubmit(), 50);
                      }}
                    >
                      Track Permission Status
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setAdReceipt(null);
                        setAdForm(INITIAL_AD_FORM);
                        setAdDirtyTe(INITIAL_AD_DIRTY_TE);
                      }}
                    >
                      Submit Another Application
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitAdvertisement} className="space-y-5 text-xs">
                  <div className="border-b border-[#E2E8F0] pb-3.5">
                    <h2 className="text-lg font-extrabold text-[#1E293B]">
                      Advertisement / Banner Display Permission Application
                    </h2>
                    <p className="font-telugu text-sm font-bold text-[#166534] mt-0.5">
                      బ్యానర్ / ప్రకటన ప్రదర్శన అనుమతి కొరకు దరఖాస్తు ఫారం (ఇంగ్లీష్ &amp; తెలుగు)
                    </p>
                    <p className="mt-1 text-[#64748B]">
                      Fill clearly below (English + Telugu) to apply for cloth, bio-degradable, or eco-material banners in village main centers. Sent to Gram Panchayat Verifier for cash tax fee receipt &rarr; Panchayat Secretary for Permission Slip.
                    </p>
                  </div>

                  {adError && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{adError}</span>
                    </div>
                  )}

                  <AdvertisementFormFields
                    form={adForm}
                    setForm={setAdForm}
                    dirtyTe={adDirtyTe}
                    setDirtyTe={setAdDirtyTe}
                  >
                    {renderLocationSelectors()}
                  </AdvertisementFormFields>

                  <div className="flex flex-wrap justify-end gap-3 pt-1">
                    <Button type="button" variant="secondary" onClick={() => selectServiceTab(null)}>
                      Cancel / <span className="font-telugu">రద్దు</span>
                    </Button>
                    <Button type="submit" variant="primary" size="lg" leftIcon={Send} disabled={adBusy}>
                      {adBusy
                        ? 'Submitting... / సమర్పిస్తోంది...'
                        : 'Submit Application / దరఖాస్తు సమర్పించండి'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ================= 2. TRACK APPLICATION ================= */}
          {activeTab === 'track' && (
            <div className="space-y-6">
              <form
                onSubmit={handleTrackSubmit}
                className="space-y-4 rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#1E293B]">
                      Track Service Request, Banner Permission, Complaint, or Appointment
                    </h2>
                    <p className="font-telugu text-sm font-bold text-[#166534]">
                      మీ దరఖాస్తు లేదా అనుమతి స్థితిని ఇక్కడ తనిఖీ చేయండి
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#64748B]">
                  Enter your Reference Number (e.g. <code>ADEGGOVA26123001</code>, <code>SREGGOVA...</code>, <code>CMEGGOVA...</code>, <code>APEGGOVA...</code>) and Registered 10-Digit Mobile Number.
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Reference Number <span className="font-telugu text-[#166534]">/ దరఖాస్తు సంఖ్య</span> *
                    </label>
                    <input
                      type="text"
                      required
                      value={trackRef}
                      onChange={(e) => setTrackRef(e.target.value)}
                      placeholder="ADEGGOVA... / SREGGOVA..."
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Registered Mobile Number <span className="font-telugu text-[#166534]">/ ఫోన్ నంబర్</span> *
                    </label>
                    <input
                      type="tel"
                      required
                      value={trackMobile}
                      onChange={(e) => setTrackMobile(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" variant="primary" className="w-full" leftIcon={Search} disabled={trackBusy}>
                      {trackBusy ? 'Checking... / వెతుకుతోంది...' : 'Track Status / స్థితి చూడండి'}
                    </Button>
                  </div>
                </div>

                {recentRefs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-[#64748B]">
                    <span>Recent on this device:</span>
                    {recentRefs.map((r) => (
                      <button
                        key={r.referenceNumber}
                        type="button"
                        onClick={() => setTrackRef(r.referenceNumber)}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono font-bold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                      >
                        {r.referenceNumber}
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {trackError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{trackError}</span>
                </div>
              )}

              <TrackApplicationView
                trackedData={trackedData}
                statusMeta={statusMeta}
                trackMobile={trackMobile}
              />
            </div>
          )}

          {/* ================= 3. REGISTER COMPLAINT ================= */}
          {activeTab === 'complaint' && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:p-8">
              {cmpReceipt ? (
                <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-[#166534]" />
                  <h2 className="text-xl font-extrabold text-[#1E293B]">
                    Complaint Registered &amp; Acknowledgement Generated
                  </h2>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-left text-xs space-y-1.5">
                    <p>
                      <strong>Complaint Number:</strong>{' '}
                      <span className="font-mono text-base font-extrabold text-[#166534]">
                        {cmpReceipt.applicationNumber}
                      </span>
                    </p>
                    <p>
                      <strong>Category:</strong> {cmpReceipt.complaintType}
                    </p>
                    <p>
                      <strong>Citizen &amp; Guardian:</strong> {cmpReceipt.citizenDetails?.fullName} (
                      {cmpReceipt.citizenDetails?.guardianRelation}: {cmpReceipt.citizenDetails?.guardianName})
                    </p>
                    <p>
                      <strong>Aadhaar (Masked):</strong> {cmpReceipt.citizenDetails?.aadhaarMasked || 'Verified'} &bull;{' '}
                      <strong>Mobile:</strong> {cmpReceipt.citizenDetails?.mobileNumber}
                    </p>
                    <p>
                      <strong>Routed To:</strong> {cmpReceipt.panchayatDetails?.villageName} Verifier &amp; Panchayat Secretary Queue
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    {canUseApiBackend() ? (
                      <a
                        href={buildCitizenAcknowledgementDownloadUrl(
                          cmpReceipt.applicationNumber,
                          cmpReceipt.citizenDetails?.mobileNumber || cmpForm.mobileNumber || trackMobile
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#14532D]"
                      >
                        <Download className="h-4 w-4" /> Download Acknowledgement Letter (PDF)
                      </a>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={Download}
                        onClick={() => openGenericCitizenAckPrint({ kind: 'Complaint / Grievance', receipt: cmpReceipt })}
                      >
                        Download / Print Acknowledgement
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" leftIcon={Printer} onClick={() => window.print()}>
                      Print
                    </Button>
                    <Button size="sm" variant="secondary" leftIcon={Search} onClick={() => setActiveTab('track')}>
                      Track Complaint
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setCmpReceipt(null);
                        setCmpForm({
                          fullName: '',
                          guardianRelation: '',
                          guardianName: '',
                          aadhaarNumber: '',
                          mobileNumber: '',
                          email: '',
                          doorNumber: '',
                          address: '',
                          complaintType: '',
                          incidentDate: new Date().toISOString().slice(0, 10),
                          description: '',
                        });
                      }}
                    >
                      Register Another Complaint
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegisterComplaint} className="space-y-5 text-xs">
                  <div className="border-b border-[#E2E8F0] pb-3">
                    <h2 className="text-lg font-extrabold text-[#1E293B]">
                      Register Citizen Complaint
                    </h2>
                    <p className="mt-0.5 text-[#64748B]">
                      Aadhaar Number and Father / Husband / Guardian Name are compulsory. Submissions go to the Panchayat Verifier &amp; Secretary Verification Queue.
                    </p>
                  </div>

                  {cmpError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                      {cmpError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="block font-bold text-[#334155]">Complaint Type *</label>
                      <select
                        required
                        value={cmpForm.complaintType}
                        onChange={(e) => setCmpForm((f) => ({ ...f, complaintType: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      >
                        <option value="">-- Select --</option>
                        <option value="Sanitation">Sanitation &amp; Waste Management</option>
                        <option value="Drinking Water">Drinking Water Supply</option>
                        <option value="Street Lights">Street Lights &amp; Electricity</option>
                        <option value="Roads & Drains">Roads &amp; Drainage Repairs</option>
                        <option value="Welfare & Pensions">Welfare &amp; Pensions</option>
                        <option value="Revenue & Survey">Revenue &amp; Survey</option>
                        <option value="Other">Other Civic Issue</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Incident Date</label>
                      <input
                        type="date"
                        value={cmpForm.incidentDate}
                        onChange={(e) => setCmpForm((f) => ({ ...f, incidentDate: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Citizen Full Name *</label>
                      <input
                        type="text"
                        required
                        value={cmpForm.fullName}
                        onChange={(e) => setCmpForm((f) => ({ ...f, fullName: e.target.value }))}
                        placeholder="Full Name as per Aadhaar"
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block font-bold text-[#334155]">Relation *</label>
                        <select
                          required
                          value={cmpForm.guardianRelation}
                          onChange={(e) => setCmpForm((f) => ({ ...f, guardianRelation: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-2 py-2.5 text-sm"
                        >
                          <option value="">-- Select --</option>
                          <option value="Father">Father</option>
                          <option value="Husband">Husband</option>
                          <option value="Mother">Mother</option>
                          <option value="Guardian">Guardian</option>
                          <option value="Spouse">Spouse</option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="block font-bold text-[#334155]">
                          Father / Husband / Guardian Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={cmpForm.guardianName}
                          onChange={(e) => setCmpForm((f) => ({ ...f, guardianName: e.target.value }))}
                          placeholder="Father / Husband / Guardian Name"
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Mobile Number (10 digits) *</label>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        pattern="[6-9][0-9]{9}"
                        value={cmpForm.mobileNumber}
                        onChange={(e) =>
                          setCmpForm((f) => ({
                            ...f,
                            mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                          }))
                        }
                        placeholder="10-digit mobile number"
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Aadhaar Number (12 digits) *</label>
                      <input
                        type="text"
                        required
                        maxLength={12}
                        pattern="[0-9]{12}"
                        value={cmpForm.aadhaarNumber}
                        onChange={(e) =>
                          setCmpForm((f) => ({
                            ...f,
                            aadhaarNumber: e.target.value.replace(/\D/g, '').slice(0, 12),
                          }))
                        }
                        placeholder="12-digit Aadhaar Number (Compulsory)"
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Email ID</label>
                      <input
                        type="email"
                        value={cmpForm.email}
                        onChange={(e) => setCmpForm((f) => ({ ...f, email: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Door Number</label>
                      <input
                        type="text"
                        value={cmpForm.doorNumber}
                        onChange={(e) => setCmpForm((f) => ({ ...f, doorNumber: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-bold text-[#334155]">Full Address</label>
                      <input
                        type="text"
                        value={cmpForm.address}
                        onChange={(e) => setCmpForm((f) => ({ ...f, address: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-bold text-[#334155]">Complaint Description *</label>
                      <textarea
                        rows={3}
                        required
                        value={cmpForm.description}
                        onChange={(e) => setCmpForm((f) => ({ ...f, description: e.target.value }))}
                        placeholder="Describe location and issue clearly..."
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {renderLocationSelectors()}

                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="lg" leftIcon={Send} disabled={cmpBusy}>
                      {cmpBusy ? 'Registering Complaint...' : 'Submit Complaint'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ================= 4. VERIFY CERTIFICATE QR ================= */}
          {activeTab === 'verify' && (
            <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
              <div>
                <h2 className="text-lg font-extrabold text-[#1E293B]">
                  Verify Certificate Authenticity (QR / Number)
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Enter or scan the Certificate Number printed on any Panchayat Secretary-issued Mana Ooru certificate PDF.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={verifyNumber}
                  onChange={(e) => setVerifyNumber(e.target.value)}
                  placeholder="Enter Certificate No. (e.g. AP-PR-VADALA-2026-XXXXXX)"
                  className="flex-1 rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 font-mono text-sm uppercase"
                />
                <Button
                  type="button"
                  variant="primary"
                  leftIcon={FileCheck2}
                  disabled={verifyBusy}
                  onClick={() => {
                    setSearchParams({ tab: 'verify', verify: verifyNumber }, { replace: true });
                    handleVerifyCertificate(verifyNumber);
                  }}
                >
                  {verifyBusy ? 'Verifying...' : 'Verify'}
                </Button>
              </div>

              {verifyError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                  {verifyError}
                </div>
              )}

              {verifyResult && (
                <div className="space-y-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-xs">
                  <p className="font-extrabold uppercase tracking-wider text-[#166534]">
                    Valid Issued Certificate Record
                  </p>
                  <p>
                    <strong>Certificate Number:</strong>{' '}
                    <span className="font-mono">{verifyResult.certificateNumber}</span>
                  </p>
                  <p>
                    <strong>Certificate Category:</strong> {verifyResult.certificateTypeName || verifyResult.certificateName}
                  </p>
                  {verifyResult.bannerSize && (
                    <p>
                      <strong>Banner Dimensions:</strong> {verifyResult.bannerSize}
                      {verifyResult.validUntil ? ` • Valid Until: ${verifyResult.validUntil}` : ''}
                    </p>
                  )}
                  <p>
                    <strong>Issued To:</strong> {verifyResult.applicantName}
                  </p>
                  <p>
                    <strong>Gram Panchayat:</strong> {verifyResult.panchayatName},{' '}
                    {verifyResult.mandalName}, {verifyResult.districtName}
                  </p>
                  <p>
                    <strong>Issued Date:</strong>{' '}
                    {new Date(verifyResult.issuedAt).toLocaleString('en-IN')}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ================= 5. BOOK AN APPOINTMENT ================= */}
          {activeTab === 'appointment' && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:p-8">
              {aptReceipt ? (
                <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
                  <CalendarCheck2 className="mx-auto h-12 w-12 text-[#166534]" />
                  <h2 className="text-xl font-extrabold text-[#1E293B]">
                    Appointment Booked &amp; Acknowledgement Generated
                  </h2>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-left text-xs space-y-1.5">
                    <p>
                      <strong>Appointment ID:</strong>{' '}
                      <span className="font-mono text-base font-extrabold text-[#166534]">
                        {aptReceipt.appointmentNumber}
                      </span>
                    </p>
                    <p>
                      <strong>Official Desk:</strong> {aptReceipt.officialRole}
                    </p>
                    <p>
                      <strong>Date &amp; Slot:</strong> {aptReceipt.preferredDate} ({aptReceipt.timeSlot})
                    </p>
                    <p>
                      <strong>Gram Panchayat:</strong> {aptReceipt.panchayatDetails?.panchayatName},{' '}
                      {aptReceipt.panchayatDetails?.mandalName}, {aptReceipt.panchayatDetails?.districtName}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    {canUseApiBackend() ? (
                      <a
                        href={buildCitizenAcknowledgementDownloadUrl(
                          aptReceipt.appointmentNumber,
                          aptReceipt.citizenDetails?.mobileNumber || aptForm.mobileNumber || trackMobile
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#14532D]"
                      >
                        <Download className="h-4 w-4" /> Download Acknowledgement Letter (PDF)
                      </a>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={Download}
                        onClick={() => openGenericCitizenAckPrint({ kind: 'Citizen Appointment', receipt: aptReceipt })}
                      >
                        Download / Print Acknowledgement
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" leftIcon={Printer} onClick={() => window.print()}>
                      Print
                    </Button>
                    <Button size="sm" variant="secondary" leftIcon={Search} onClick={() => setActiveTab('track')}>
                      Track Appointment
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setAptReceipt(null);
                        setAptForm({
                          fullName: '',
                          mobileNumber: '',
                          email: '',
                          aadhaarNumber: '',
                          officialRole: '',
                          preferredDate: '',
                          timeSlot: '',
                          purpose: '',
                        });
                      }}
                    >
                      Book Another
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBookAppointment} className="space-y-5 text-xs">
                  <div className="border-b border-[#E2E8F0] pb-3">
                    <h2 className="text-lg font-extrabold text-[#1E293B]">
                      Book an Appointment with Grama Sachivalayam Official
                    </h2>
                    <p className="mt-0.5 text-[#64748B]">
                      Schedule a visit slot with Panchayat Secretary, Verifier, Digital Assistant, or Village Surveyor.
                    </p>
                  </div>

                  {aptError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                      {aptError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="block font-bold text-[#334155]">Official / Desk *</label>
                      <select
                        required
                        value={aptForm.officialRole}
                        onChange={(e) => setAptForm((a) => ({ ...a, officialRole: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      >
                        <option value="">-- Select --</option>
                        <option value="Panchayat Secretary">Panchayat Secretary</option>
                        <option value="Verifier / Gumastha Level-1">Verifier / Gumastha Level-1</option>
                        <option value="Computer Operator / Digital Assistant">Computer Operator / Digital Assistant</option>
                        <option value="Village Surveyor / VRO">Village Surveyor / VRO</option>
                        <option value="Welfare Assistant">Welfare Assistant</option>
                        <option value="Agriculture Assistant">Agriculture Assistant</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Preferred Date *</label>
                      <input
                        type="date"
                        required
                        min={new Date().toISOString().slice(0, 10)}
                        value={aptForm.preferredDate}
                        onChange={(e) => setAptForm((a) => ({ ...a, preferredDate: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Time Slot *</label>
                      <select
                        required
                        value={aptForm.timeSlot}
                        onChange={(e) => setAptForm((a) => ({ ...a, timeSlot: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      >
                        <option value="">-- Select --</option>
                        <option value="10:00 AM - 11:30 AM">10:00 AM - 11:30 AM</option>
                        <option value="11:30 AM - 01:00 PM">11:30 AM - 01:00 PM</option>
                        <option value="02:30 PM - 04:00 PM">02:30 PM - 04:00 PM</option>
                        <option value="04:00 PM - 05:00 PM">04:00 PM - 05:00 PM</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Citizen Full Name *</label>
                      <input
                        type="text"
                        required
                        value={aptForm.fullName}
                        onChange={(e) => setAptForm((a) => ({ ...a, fullName: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={aptForm.mobileNumber}
                        onChange={(e) =>
                          setAptForm((a) => ({
                            ...a,
                            mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#334155]">Email ID</label>
                      <input
                        type="email"
                        value={aptForm.email}
                        onChange={(e) => setAptForm((a) => ({ ...a, email: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-bold text-[#334155]">Purpose of Visit *</label>
                      <textarea
                        rows={2}
                        required
                        value={aptForm.purpose}
                        onChange={(e) => setAptForm((a) => ({ ...a, purpose: e.target.value }))}
                        placeholder="e.g. Verification of documents for Residence Certificate or House Tax assessment"
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {renderLocationSelectors()}

                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="lg" leftIcon={CalendarCheck2} disabled={aptBusy}>
                      {aptBusy ? 'Booking Appointment...' : 'Confirm Appointment'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ================= 6. FEEDBACK SUBMISSION ================= */}
          {activeTab === 'feedback' && (
            <div className="mx-auto max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:p-8">
              {fbReceipt ? (
                <div className="space-y-4 py-6 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-[#166534]" />
                  <h2 className="text-xl font-extrabold text-[#1E293B]">
                    Thank You for Your Feedback!
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Feedback Reference:{' '}
                    <strong className="font-mono text-sm text-[#166534]">{fbReceipt.feedbackNumber}</strong>
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    {canUseApiBackend() ? (
                      <a
                        href={buildCitizenAcknowledgementDownloadUrl(
                          fbReceipt.feedbackNumber,
                          fbReceipt.mobileNumber || fbForm.mobileNumber || trackMobile
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#14532D]"
                      >
                        <Download className="h-4 w-4" /> Download Acknowledgement Letter (PDF)
                      </a>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={Download}
                        onClick={() => openGenericCitizenAckPrint({ kind: 'Citizen Feedback', receipt: fbReceipt })}
                      >
                        Download / Print Acknowledgement
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setFbReceipt(null)}>
                      Submit Another Feedback
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitFeedback} className="space-y-5 text-xs">
                  <div className="border-b border-[#E2E8F0] pb-3">
                    <h2 className="text-lg font-extrabold text-[#1E293B]">
                      Citizen Feedback Submission
                    </h2>
                    <p className="mt-0.5 text-[#64748B]">
                      Share suggestions or rate Grama Sachivalayam service delivery in your Panchayat.
                    </p>
                  </div>

                  {fbError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                      {fbError}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="block font-bold text-[#334155]">Service Rating *</label>
                      <div className="mt-1.5 flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFbForm((f) => ({ ...f, rating: star }))}
                            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-bold cursor-pointer ${
                              fbForm.rating >= star
                                ? 'border-amber-400 bg-amber-50 text-amber-700'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]'
                            }`}
                          >
                            <Star className="h-3.5 w-3.5 fill-current" />
                            <span>{star}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block font-bold text-[#334155]">Citizen Name *</label>
                        <input
                          type="text"
                          required
                          value={fbForm.fullName}
                          onChange={(e) => setFbForm((f) => ({ ...f, fullName: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#334155]">Mobile Number *</label>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          value={fbForm.mobileNumber}
                          onChange={(e) =>
                            setFbForm((f) => ({
                              ...f,
                              mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#334155]">Email ID</label>
                        <input
                          type="email"
                          value={fbForm.email}
                          onChange={(e) => setFbForm((f) => ({ ...f, email: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#334155]">Feedback Category *</label>
                        <select
                          required
                          value={fbForm.category}
                          onChange={(e) => setFbForm((f) => ({ ...f, category: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm"
                        >
                          <option value="">-- Select --</option>
                          <option value="Citizen Services & Certificates">Citizen Services &amp; Certificates</option>
                          <option value="Complaint Resolution">Complaint Resolution</option>
                          <option value="Panchayat Administration">Panchayat Administration</option>
                          <option value="Mana Ooru Portal Experience">Mana Ooru Portal Experience</option>
                        </select>
                      </div>
                    </div>

                    {renderLocationSelectors()}

                    <div>
                      <label className="block font-bold text-[#334155]">Your Feedback / Suggestions *</label>
                      <textarea
                        rows={3}
                        required
                        value={fbForm.comments}
                        onChange={(e) => setFbForm((f) => ({ ...f, comments: e.target.value }))}
                        placeholder="Share your feedback or suggestions..."
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" leftIcon={Send} disabled={fbBusy}>
                      {fbBusy ? 'Submitting...' : 'Submit Feedback'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ================= 7. DEPARTMENTAL SERVICES (CARDS OF OTHER DEPT SITES & SERVICES) ================= */}
          {activeTab === 'departmental' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs">
                <p className="text-xs font-semibold text-[#64748B]">
                  Showing <span className="font-bold text-[#166534]">{combinedDepartments.length}</span> departments
                </p>
                <CompactSearchFilterBar
                  searchTerm={deptSearch}
                  onSearchChange={setDeptSearch}
                  searchPlaceholder="Search departments or services..."
                  filterOptions={deptCategories}
                  selectedFilter={deptCategory}
                  onFilterChange={setDeptCategory}
                  filterLabel="Filter"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {combinedDepartments.map((dept) => (
                  <article
                    key={dept.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs transition-all hover:border-[#166534]/40 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                          {dept.category}
                        </span>
                        <Building2 className="h-4 w-4 text-[#166534]" />
                      </div>
                      <h3 className="mt-3 text-base font-extrabold text-[#1E293B]">{dept.name}</h3>
                      <p className="mt-1 text-xs text-[#64748B]">{dept.description}</p>

                      {dept.services?.length > 0 && (
                        <div className="mt-3 space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                            Key Services
                          </p>
                          <ul className="space-y-1 text-xs text-[#475569]">
                            {dept.services.map((s, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 border-t border-[#E2E8F0] pt-3">
                      {dept.portalUrl ? (
                        <a
                          href={dept.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#166534]/30 bg-emerald-50/70 px-4 py-2 text-xs font-bold text-[#166534] transition-colors hover:bg-[#166534] hover:text-white"
                        >
                          <span>Visit Official Department Site</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">
                          Official URL not configured
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );

  if (!ctx.hasRouteContext || ctx.insidePortalLayout) {
    return mainBody;
  }

  return mainBody;
}

export default CitizenServicesPage;
