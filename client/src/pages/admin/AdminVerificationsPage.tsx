import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Filter,
  Github,
  Globe,
  Linkedin,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Pagination } from '../../components/common/Pagination';
import { useToast } from '../../context/ToastContext';

type ApplicationStatus = 'Pending Review' | 'Needs Info' | 'Approved' | 'Rejected';
type SkillCategory = 'Technology' | 'Languages' | 'Creative Arts' | 'Business' | 'Lifestyle';

interface VerificationChecklist {
  identityConfirmed: boolean;
  portfolioVerified: boolean;
  skillProficiencyChecked: boolean;
}

interface CertificatePreview {
  id: string;
  title: string;
  issuer: string;
  issuedDate: string;
  fileName: string;
  fileSize: string;
}

interface PortfolioLinks {
  portfolio?: string;
  github?: string;
  linkedin?: string;
}

interface MentorApplication {
  id: string;
  name: string;
  email: string;
  category: SkillCategory;
  appliedSkills: string[];
  experienceLabel: string;
  credentialSummary: string;
  submittedDate: string;
  status: ApplicationStatus;
  bio: string;
  links: PortfolioLinks;
  certificates: CertificatePreview[];
  checklist: VerificationChecklist;
  reviewNote?: string;
  rejectionReason?: string;
}

const STATUS_FILTERS: Array<'All Applications' | ApplicationStatus> = [
  'All Applications',
  'Pending Review',
  'Needs Info',
  'Approved',
  'Rejected',
];

const CATEGORY_FILTERS: Array<'All Categories' | SkillCategory> = [
  'All Categories',
  'Technology',
  'Languages',
  'Creative Arts',
  'Business',
  'Lifestyle',
];

const REJECTION_REASONS = [
  'Incomplete Portfolio',
  'Insufficient Teaching / Industry Experience',
  'Unverifiable Credentials',
  'Skill Assessment Below Threshold',
  'Duplicate or Policy Violation',
];

const CHECKLIST_ITEMS: Array<{
  key: keyof VerificationChecklist;
  label: string;
  description: string;
}> = [
  {
    key: 'identityConfirmed',
    label: 'Identity Confirmed',
    description: 'Government ID or verified institutional email matches applicant profile.',
  },
  {
    key: 'portfolioVerified',
    label: 'Portfolio Verified',
    description: 'Submitted portfolio, GitHub, or LinkedIn links resolve to authentic work.',
  },
  {
    key: 'skillProficiencyChecked',
    label: 'Skill Proficiency Checked',
    description: 'Certificates and teaching sample meet SkillSwap mentor quality standards.',
  },
];

const INITIAL_APPLICATIONS: MentorApplication[] = [
  {
    id: 'MNT-2041',
    name: 'Elena Rostova',
    email: 'elena.rostova@devcraft.io',
    category: 'Technology',
    appliedSkills: ['TypeScript', 'System Design', 'React'],
    experienceLabel: '7 yrs • Senior Staff Engineer',
    credentialSummary: 'AWS Solutions Architect',
    submittedDate: 'Dec 7, 2026',
    status: 'Pending Review',
    bio: 'Staff frontend & distributed systems architect with 7 years mentoring junior engineers through production React migrations and scalable API design.',
    links: {
      portfolio: 'https://elenarostova.dev',
      github: 'https://github.com/erostova',
      linkedin: 'https://linkedin.com/in/elena-rostova',
    },
    certificates: [
      {
        id: 'cert-1',
        title: 'AWS Certified Solutions Architect – Professional',
        issuer: 'Amazon Web Services',
        issuedDate: 'Aug 2025',
        fileName: 'aws_architect_pro.pdf',
        fileSize: '1.4 MB',
      },
      {
        id: 'cert-2',
        title: 'Engineering Mentorship Excellence Badge',
        issuer: 'TechLead Guild',
        issuedDate: 'Mar 2026',
        fileName: 'mentorship_guild_cert.pdf',
        fileSize: '860 KB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: true,
      skillProficiencyChecked: false,
    },
  },
  {
    id: 'MNT-2040',
    name: 'Kenji Takahashi',
    email: 'kenji.t@lingobridge.jp',
    category: 'Languages',
    appliedSkills: ['Japanese JLPT N1', 'Business Conversation'],
    experienceLabel: '6 yrs • Certified Instructor',
    credentialSummary: 'JLPT N1 & TESOL Certified',
    submittedDate: 'Dec 7, 2026',
    status: 'Pending Review',
    bio: 'Bilingual language coach specializing in technical and business Japanese for software teams relocating to Tokyo or partnering with Japanese firms.',
    links: {
      portfolio: 'https://lingobridge.jp/kenji',
      linkedin: 'https://linkedin.com/in/kenji-takahashi-jp',
    },
    certificates: [
      {
        id: 'cert-3',
        title: 'Japanese Language Teaching Competency Certificate',
        issuer: 'JEES Tokyo',
        issuedDate: 'Jan 2024',
        fileName: 'jees_teaching_license.pdf',
        fileSize: '2.1 MB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: false,
      skillProficiencyChecked: false,
    },
  },
  {
    id: 'MNT-2039',
    name: 'Camille Laurent',
    email: 'camille@atelierlaurent.fr',
    category: 'Creative Arts',
    appliedSkills: ['Figma UI Systems', 'Brand Typography', 'Motion'],
    experienceLabel: '8 yrs • Design Director',
    credentialSummary: 'Red Dot Award Laureate',
    submittedDate: 'Dec 6, 2026',
    status: 'Pending Review',
    bio: 'Independent product design director leading critique circles on accessible component libraries, editorial grid systems, and micro-interaction craft.',
    links: {
      portfolio: 'https://atelierlaurent.fr',
      linkedin: 'https://linkedin.com/in/camille-laurent',
    },
    certificates: [
      {
        id: 'cert-4',
        title: 'Master of Visual Communication Diploma',
        issuer: 'Gobelins Paris',
        issuedDate: 'Jun 2019',
        fileName: 'gobelins_diploma_scan.pdf',
        fileSize: '3.2 MB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: true,
      skillProficiencyChecked: false,
    },
  },
  {
    id: 'MNT-2038',
    name: 'Marcus Vance',
    email: 'mvance@northstarvc.com',
    category: 'Business',
    appliedSkills: ['Financial Modeling', 'SaaS GTM', 'Pitch Decks'],
    experienceLabel: '10 yrs • Fractional CFO',
    credentialSummary: 'CFA Charterholder',
    submittedDate: 'Dec 6, 2026',
    status: 'Pending Review',
    bio: 'Former startup CFO helping first-time founders build unit economics models, board reporting packages, and seed fundraising narratives.',
    links: {
      portfolio: 'https://vanceadvisory.co',
      linkedin: 'https://linkedin.com/in/marcus-vance-cfa',
    },
    certificates: [
      {
        id: 'cert-5',
        title: 'Chartered Financial Analyst (CFA) Charter',
        issuer: 'CFA Institute',
        issuedDate: 'Oct 2021',
        fileName: 'cfa_charter_verification.pdf',
        fileSize: '1.1 MB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: false,
      skillProficiencyChecked: false,
    },
  },
  {
    id: 'MNT-2037',
    name: 'Priya Subramanian',
    email: 'priya.subra@mlops-lab.org',
    category: 'Technology',
    appliedSkills: ['Python', 'PyTorch', 'LLM Evaluation'],
    experienceLabel: '5 yrs • ML Research Lead',
    credentialSummary: 'PhD Machine Learning',
    submittedDate: 'Dec 5, 2026',
    status: 'Pending Review',
    bio: 'Applied ML researcher guiding practitioners through dataset curation, fine-tuning workflows, and deterministic model evaluation harnesses.',
    links: {
      portfolio: 'https://priyasubra.ai',
      github: 'https://github.com/priya-ml',
      linkedin: 'https://linkedin.com/in/priya-subramanian',
    },
    certificates: [
      {
        id: 'cert-6',
        title: 'Deep Learning Specialization & Research Fellowship',
        issuer: 'IIT Madras AI Lab',
        issuedDate: 'May 2023',
        fileName: 'iitm_ai_fellowship.pdf',
        fileSize: '1.8 MB',
      },
    ],
    checklist: {
      identityConfirmed: false,
      portfolioVerified: true,
      skillProficiencyChecked: true,
    },
  },
  {
    id: 'MNT-2036',
    name: 'Clara Lindqvist',
    email: 'clara@nordicculinary.se',
    category: 'Lifestyle',
    appliedSkills: ['Artisan Sourdough', 'Fermentation', 'Meal Prep'],
    experienceLabel: '9 yrs • Head Baker & Author',
    credentialSummary: 'Certified Master Baker',
    submittedDate: 'Dec 5, 2026',
    status: 'Pending Review',
    bio: 'Published culinary educator teaching home bakers hydration ratios, wild starter cultivation, and structured weekly kitchen workflows.',
    links: {
      portfolio: 'https://nordicculinary.se/workshops',
      linkedin: 'https://linkedin.com/in/clara-lindqvist',
    },
    certificates: [
      {
        id: 'cert-7',
        title: 'Nordic Artisan Guild Master Baker Diploma',
        issuer: 'Stockholm Culinary Guild',
        issuedDate: 'Sep 2022',
        fileName: 'master_baker_diploma.pdf',
        fileSize: '2.4 MB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: false,
      skillProficiencyChecked: false,
    },
  },
  {
    id: 'MNT-2035',
    name: 'Mateo Alvarez',
    email: 'mateo@hablaspanish.es',
    category: 'Languages',
    appliedSkills: ['Spanish DELE C2', 'Medical Spanish'],
    experienceLabel: '5 yrs • University Lecturer',
    credentialSummary: 'Instituto Cervantes DELE Examiner',
    submittedDate: 'Dec 4, 2026',
    status: 'Pending Review',
    bio: 'Certified DELE oral examiner providing structured pronunciation drills and healthcare communication coaching for clinicians.',
    links: {
      portfolio: 'https://hablaspanish.es/mateo',
      linkedin: 'https://linkedin.com/in/mateo-alvarez-es',
    },
    certificates: [
      {
        id: 'cert-8',
        title: 'Accredited DELE Examiner Credential (C1/C2)',
        issuer: 'Instituto Cervantes',
        issuedDate: 'Nov 2024',
        fileName: 'cervantes_dele_examiner.pdf',
        fileSize: '980 KB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: true,
      skillProficiencyChecked: false,
    },
  },
  {
    id: 'MNT-2034',
    name: 'Devon Brooks',
    email: 'devon.brooks@cloudnative.dev',
    category: 'Technology',
    appliedSkills: ['Kubernetes', 'Terraform', 'Go'],
    experienceLabel: '4 yrs • SRE Lead',
    credentialSummary: 'CKA & Terraform Associate',
    submittedDate: 'Dec 3, 2026',
    status: 'Needs Info',
    bio: 'Site reliability engineer coaching backend developers on zero-downtime deployments and observability pipelines.',
    links: {
      github: 'https://github.com/dbrooks-sre',
      linkedin: 'https://linkedin.com/in/devon-brooks',
    },
    certificates: [
      {
        id: 'cert-9',
        title: 'Certified Kubernetes Administrator (CKA)',
        issuer: 'CNCF / Linux Foundation',
        issuedDate: 'Feb 2025',
        fileName: 'cncf_cka_badge.pdf',
        fileSize: '740 KB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: false,
      skillProficiencyChecked: false,
    },
    reviewNote: 'Please upload a clearer CKA credential ID page or public Credly verification URL.',
  },
  {
    id: 'MNT-2033',
    name: 'Nadia Al-Mansoor',
    email: 'nadia@soundforge.studio',
    category: 'Creative Arts',
    appliedSkills: ['Ableton Live', 'Mixing & Mastering'],
    experienceLabel: '6 yrs • Audio Producer',
    credentialSummary: 'Berklee Music Production Cert',
    submittedDate: 'Dec 2, 2026',
    status: 'Needs Info',
    bio: 'Sound designer and mixing engineer helping independent musicians polish stems and prepare streaming masters.',
    links: {
      portfolio: 'https://soundforge.studio/nadia',
    },
    certificates: [
      {
        id: 'cert-10',
        title: 'Professional Certificate in Audio Mixing',
        issuer: 'Berklee Online',
        issuedDate: 'Jul 2024',
        fileName: 'berklee_mixing_cert.pdf',
        fileSize: '1.2 MB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: true,
      skillProficiencyChecked: false,
    },
    reviewNote: 'Requested 2 before/after stem samples or lesson syllabus outline for proficiency check.',
  },
  {
    id: 'MNT-2032',
    name: 'Hannah Osei',
    email: 'hannah@mindfulbreath.uk',
    category: 'Lifestyle',
    appliedSkills: ['Vinyasa Yoga', 'Posture Ergonomics'],
    experienceLabel: '5 yrs • Wellness Coach',
    credentialSummary: 'RYT-500 Registered Teacher',
    submittedDate: 'Dec 1, 2026',
    status: 'Needs Info',
    bio: 'Desk ergonomics specialist and RYT-500 instructor designing 20-minute mobility sessions for remote knowledge workers.',
    links: {
      portfolio: 'https://mindfulbreath.uk',
      linkedin: 'https://linkedin.com/in/hannah-osei',
    },
    certificates: [
      {
        id: 'cert-11',
        title: 'RYT-500 Teaching Registry Document',
        issuer: 'Yoga Alliance',
        issuedDate: 'Apr 2024',
        fileName: 'ryt500_registry.pdf',
        fileSize: '1.5 MB',
      },
    ],
    checklist: {
      identityConfirmed: false,
      portfolioVerified: true,
      skillProficiencyChecked: true,
    },
    reviewNote: 'Awaiting photo ID match for final identity verification step.',
  },
  {
    id: 'MNT-2031',
    name: 'Lucas Meyer',
    email: 'lucas.meyer@growthops.de',
    category: 'Business',
    appliedSkills: ['Product Analytics', 'B2B Pricing', 'SQL'],
    experienceLabel: '8 yrs • VP of Product',
    credentialSummary: 'Reforge Alumni & Mentor',
    submittedDate: 'Nov 29, 2026',
    status: 'Approved',
    bio: 'Product executive helping mid-stage PMs sharpen experimentation frameworks and monetization strategy.',
    links: {
      portfolio: 'https://lucasmeyer.io',
      linkedin: 'https://linkedin.com/in/lucas-meyer-pm',
    },
    certificates: [
      {
        id: 'cert-12',
        title: 'Reforge Executive Product Strategy Cohort',
        issuer: 'Reforge',
        issuedDate: 'Mar 2025',
        fileName: 'reforge_exec_cert.pdf',
        fileSize: '910 KB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: true,
      skillProficiencyChecked: true,
    },
  },
  {
    id: 'MNT-2030',
    name: 'Sofia Chen',
    email: 'sofia.chen@pixelcraft.co',
    category: 'Technology',
    appliedSkills: ['Next.js', 'Web Accessibility', 'CSS Architecture'],
    experienceLabel: '6 yrs • Principal Frontend Eng',
    credentialSummary: 'IAAP CPACC Certified',
    submittedDate: 'Nov 28, 2026',
    status: 'Approved',
    bio: 'Accessibility advocate and frontend lead mentoring engineers on WCAG 2.2 compliance and semantic component design.',
    links: {
      portfolio: 'https://sofiachen.dev',
      github: 'https://github.com/sofiachen-a11y',
      linkedin: 'https://linkedin.com/in/sofia-chen-a11y',
    },
    certificates: [
      {
        id: 'cert-13',
        title: 'Certified Professional in Accessibility Core Competencies',
        issuer: 'IAAP',
        issuedDate: 'Jan 2025',
        fileName: 'iaap_cpacc_cert.pdf',
        fileSize: '1.0 MB',
      },
    ],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: true,
      skillProficiencyChecked: true,
    },
  },
  {
    id: 'MNT-2029',
    name: 'Tyler Reed',
    email: 'treed99@quickmail.net',
    category: 'Business',
    appliedSkills: ['Dropshipping', 'Ad Copy'],
    experienceLabel: '1 yr • Independent Seller',
    credentialSummary: 'No formal credential attached',
    submittedDate: 'Nov 26, 2026',
    status: 'Rejected',
    bio: 'Looking to teach e-commerce ad scaling tactics.',
    links: {},
    certificates: [],
    checklist: {
      identityConfirmed: true,
      portfolioVerified: false,
      skillProficiencyChecked: false,
    },
    rejectionReason: 'Incomplete Portfolio',
  },
];

const STATUS_STYLE_MAP: Record<
  ApplicationStatus,
  { badge: string; dot: string; icon: React.ComponentType<{ className?: string }> }
> = {
  'Pending Review': {
    badge: 'bg-amber-50 text-[#B45309] border-amber-200',
    dot: 'bg-[#D9822B]',
    icon: Clock,
  },
  'Needs Info': {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
    icon: AlertCircle,
  },
  Approved: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    icon: CheckCircle2,
  },
  Rejected: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
    icon: XCircle,
  },
};

const CATEGORY_STYLE_MAP: Record<SkillCategory, string> = {
  Technology: 'bg-slate-100 text-slate-700 border-slate-200',
  Languages: 'bg-teal-50 text-teal-700 border-teal-200',
  'Creative Arts': 'bg-violet-50 text-violet-700 border-violet-200',
  Business: 'bg-amber-50 text-[#B45309] border-amber-200',
  Lifestyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const PAGE_SIZE = 8;
const BASE_VERIFIED_MENTORS = 40; // + 2 initial Approved applications = 42 Verified Mentors

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export const AdminVerificationsPage: React.FC = () => {
  const toast = useToast();

  const [applications, setApplications] = useState<MentorApplication[]>(INITIAL_APPLICATIONS);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All Applications' | ApplicationStatus>(
    'All Applications'
  );
  const [categoryFilter, setCategoryFilter] = useState<'All Categories' | SkillCategory>(
    'All Categories'
  );
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(null);
  const [infoNoteDraft, setInfoNoteDraft] = useState('');
  const [showInfoInput, setShowInfoInput] = useState(false);
  const [rejectionReason, setRejectionReason] = useState(REJECTION_REASONS[0]);
  const [showRejectControls, setShowRejectControls] = useState(false);

  const selectedApplication = useMemo(
    () => applications.find((app) => app.id === selectedApplicationId) ?? null,
    [applications, selectedApplicationId]
  );

  // Close drawer on Escape
  useEffect(() => {
    if (!selectedApplicationId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedApplicationId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedApplicationId]);

  const counts = useMemo(() => {
    let pending = 0;
    let needsInfo = 0;
    let approved = 0;
    let rejected = 0;
    for (const app of applications) {
      if (app.status === 'Pending Review') pending += 1;
      else if (app.status === 'Needs Info') needsInfo += 1;
      else if (app.status === 'Approved') approved += 1;
      else if (app.status === 'Rejected') rejected += 1;
    }
    return {
      pending,
      needsInfo,
      verifiedMentors: BASE_VERIFIED_MENTORS + approved,
      rejected,
    };
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'All Applications' && app.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'All Categories' && app.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return (
        app.name.toLowerCase().includes(query) ||
        app.email.toLowerCase().includes(query) ||
        app.category.toLowerCase().includes(query) ||
        app.id.toLowerCase().includes(query) ||
        app.appliedSkills.some((skill) => skill.toLowerCase().includes(query))
      );
    });
  }, [applications, searchQuery, statusFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredApplications.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedApplications = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredApplications.slice(start, start + PAGE_SIZE);
  }, [filteredApplications, safePage]);

  const openReviewDrawer = (app: MentorApplication) => {
    setSelectedApplicationId(app.id);
    setInfoNoteDraft(app.reviewNote ?? '');
    setShowInfoInput(app.status === 'Needs Info');
    setRejectionReason(app.rejectionReason ?? REJECTION_REASONS[0]);
    setShowRejectControls(false);
  };

  const closeReviewDrawer = () => {
    setSelectedApplicationId(null);
    setShowInfoInput(false);
    setShowRejectControls(false);
  };

  const handleToggleChecklist = (key: keyof VerificationChecklist) => {
    if (!selectedApplication) return;
    setApplications((prev) =>
      prev.map((app) =>
        app.id === selectedApplication.id
          ? {
              ...app,
              checklist: {
                ...app.checklist,
                [key]: !app.checklist[key],
              },
            }
          : app
      )
    );
  };

  const handleApproveApplication = () => {
    if (!selectedApplication) return;
    setApplications((prev) =>
      prev.map((app) =>
        app.id === selectedApplication.id
          ? {
              ...app,
              status: 'Approved',
              reviewNote: undefined,
              rejectionReason: undefined,
              checklist: {
                identityConfirmed: true,
                portfolioVerified: true,
                skillProficiencyChecked: true,
              },
            }
          : app
      )
    );
    toast.success(
      `${selectedApplication.name} has been granted the Verified Mentor badge.`,
      'Mentor Approved'
    );
    closeReviewDrawer();
  };

  const handleRequestMoreInfo = () => {
    if (!selectedApplication) return;
    if (!showInfoInput) {
      setShowInfoInput(true);
      setShowRejectControls(false);
      return;
    }
    const trimmed = infoNoteDraft.trim();
    if (!trimmed) {
      toast.warning('Please enter a note explaining what additional information is needed.');
      return;
    }
    setApplications((prev) =>
      prev.map((app) =>
        app.id === selectedApplication.id
          ? {
              ...app,
              status: 'Needs Info',
              reviewNote: trimmed,
              rejectionReason: undefined,
            }
          : app
      )
    );
    toast.info(
      `Requested additional credentials from ${selectedApplication.name}.`,
      'Status Updated'
    );
    closeReviewDrawer();
  };

  const handleRejectApplication = () => {
    if (!selectedApplication) return;
    if (!showRejectControls) {
      setShowRejectControls(true);
      setShowInfoInput(false);
      return;
    }
    setApplications((prev) =>
      prev.map((app) =>
        app.id === selectedApplication.id
          ? {
              ...app,
              status: 'Rejected',
              rejectionReason,
            }
          : app
      )
    );
    toast.error(
      `${selectedApplication.name}'s application was rejected (${rejectionReason}).`,
      'Application Rejected'
    );
    closeReviewDrawer();
  };

  const handleFilterStatus = (nextStatus: 'All Applications' | ApplicationStatus) => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleFilterCategory = (nextCategory: 'All Categories' | SkillCategory) => {
    setCategoryFilter(nextCategory);
    setCurrentPage(1);
  };

  const completedChecksCount = selectedApplication
    ? Object.values(selectedApplication.checklist).filter(Boolean).length
    : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Mentor Verifications"
        subtitle="Review mentor credentials, portfolio links, skill assessments, and approve verified mentor badges"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header & Status Summary Strip */}
        <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
                <BadgeCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                  Mentor Verifications
                </h1>
                <p className="text-sm text-slate-500">
                  Review mentor credentials, portfolio links, skill assessments, and approve verified mentor badges
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-[#B45309] shadow-xs">
              <span className="h-2 w-2 rounded-full bg-[#D9822B]" />
              {counts.pending} Pending Review
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-xs">
              <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
              {counts.verifiedMentors} Verified Mentors
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-sky-700 shadow-xs">
              <AlertCircle className="h-3.5 w-3.5 text-sky-600" />
              {counts.needsInfo} Needs Info
            </span>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by applicant name, email, or skill category..."
                aria-label="Search mentor applications"
                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
              />
            </div>

            {/* Skill Category Dropdown */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Filter className="h-3.5 w-3.5 text-[#D9822B]" />
                <span>Category:</span>
              </div>
              <select
                value={categoryFilter}
                onChange={(e) =>
                  handleFilterCategory(e.target.value as 'All Categories' | SkillCategory)
                }
                aria-label="Filter by skill category"
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A] focus:border-[#D9822B] focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
              >
                {CATEGORY_FILTERS.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {STATUS_FILTERS.map((status) => {
              const isActive = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleFilterStatus(status)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#D9822B] text-white shadow-xs'
                      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  {status}
                </button>
              );
            })}
            <span className="ml-auto text-xs text-slate-500">
              Showing {filteredApplications.length} of {applications.length} applications
            </span>
          </div>
        </section>

        {/* Mentor Applications Table */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Applicant
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Applied Skills
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Experience &amp; Credentials
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Submitted Date
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedApplications.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <BadgeCheck className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          No mentor applications match your filters
                        </p>
                        <p className="text-xs text-slate-500">
                          Try clearing your search query or switching status and category filters.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedApplications.map((app) => {
                    const statusStyle = STATUS_STYLE_MAP[app.status];
                    const StatusIcon = statusStyle.icon;
                    return (
                      <tr
                        key={app.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        {/* Applicant */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-xs font-bold text-[#B45309] ring-1 ring-amber-200/80">
                              {getInitials(app.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-semibold text-[#0F172A]">
                                  {app.name}
                                </span>
                                <span className="text-[11px] font-medium text-slate-400">
                                  {app.id}
                                </span>
                              </div>
                              <p className="truncate text-xs text-slate-500">{app.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* Applied Skills */}
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                CATEGORY_STYLE_MAP[app.category]
                              }`}
                            >
                              {app.category}
                            </span>
                            {app.appliedSkills.map((skill) => (
                              <span
                                key={skill}
                                className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-slate-700"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Experience & Credentials */}
                        <td className="px-5 py-4">
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-[#0F172A]">
                              {app.experienceLabel}
                            </p>
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50/80 px-2 py-0.5 text-[11px] font-medium text-[#B45309] ring-1 ring-amber-200/60">
                              <Award className="h-3 w-3 text-[#D9822B]" />
                              {app.credentialSummary}
                            </span>
                          </div>
                        </td>

                        {/* Submitted Date */}
                        <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-600">
                          <div className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {app.submittedDate}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle.badge}`}
                          >
                            <StatusIcon className="h-3.5 w-3.5" />
                            {app.status}
                          </span>
                        </td>

                        {/* Action */}
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => openReviewDrawer(app)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9822B]/30 bg-[#FEF3C7]/60 px-3 py-1.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Review Application
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Page <span className="font-semibold text-[#0F172A]">{safePage}</span> of{' '}
              <span className="font-semibold text-[#0F172A]">{totalPages}</span>
            </p>
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        </section>
      </main>

      {/* Slide-Over Application Review Drawer */}
      {selectedApplication && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[1px]"
          onClick={closeReviewDrawer}
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-drawer-title"
        >
          <aside
            className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl border-l border-[#E2E8F0]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-sm font-bold text-[#B45309] ring-1 ring-amber-200">
                  {getInitials(selectedApplication.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="review-drawer-title"
                      className="text-lg font-bold text-[#0F172A]"
                    >
                      {selectedApplication.name}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        STATUS_STYLE_MAP[selectedApplication.status].badge
                      }`}
                    >
                      {selectedApplication.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedApplication.email} • {selectedApplication.id} • Submitted{' '}
                    {selectedApplication.submittedDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeReviewDrawer}
                aria-label="Close application review drawer"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Bio */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Applicant Bio &amp; Teaching Focus
                </h3>
                <p className="mt-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-slate-700">
                  {selectedApplication.bio}
                </p>
              </div>

              {/* Claimed Skills & Experience */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Claimed Skills
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        CATEGORY_STYLE_MAP[selectedApplication.category]
                      }`}
                    >
                      {selectedApplication.category}
                    </span>
                    {selectedApplication.appliedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#0F172A]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Portfolio, GitHub &amp; LinkedIn Links
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {selectedApplication.links.portfolio && (
                      <a
                        href={selectedApplication.links.portfolio}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#D9822B] hover:text-[#D9822B]"
                      >
                        <Globe className="h-3.5 w-3.5 text-[#D9822B]" />
                        Portfolio
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </a>
                    )}
                    {selectedApplication.links.github && (
                      <a
                        href={selectedApplication.links.github}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#D9822B] hover:text-[#D9822B]"
                      >
                        <Github className="h-3.5 w-3.5 text-slate-700" />
                        GitHub
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </a>
                    )}
                    {selectedApplication.links.linkedin && (
                      <a
                        href={selectedApplication.links.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#D9822B] hover:text-[#D9822B]"
                      >
                        <Linkedin className="h-3.5 w-3.5 text-sky-600" />
                        LinkedIn
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </a>
                    )}
                    {!selectedApplication.links.portfolio &&
                      !selectedApplication.links.github &&
                      !selectedApplication.links.linkedin && (
                        <span className="text-xs text-slate-400">
                          No external portfolio links submitted.
                        </span>
                      )}
                  </div>
                </div>
              </div>

              {/* Uploaded Certificate Preview Cards */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Uploaded Certificates &amp; Credentials
                  </h3>
                  <span className="text-xs text-slate-400">
                    {selectedApplication.certificates.length} document(s)
                  </span>
                </div>
                {selectedApplication.certificates.length === 0 ? (
                  <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-center text-xs text-slate-500">
                    No certificate files were uploaded by this applicant.
                  </div>
                ) : (
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    {selectedApplication.certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#D9822B]">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#0F172A]">
                              {cert.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {cert.issuer} • {cert.issuedDate}
                            </p>
                            <p className="mt-1 text-[11px] font-medium text-slate-400">
                              {cert.fileName} ({cert.fileSize})
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            toast.info(`Previewing ${cert.fileName} (${cert.issuer}).`)
                          }
                          className="shrink-0 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#D9822B] hover:text-[#D9822B]"
                        >
                          Preview
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Verification Checklist */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Verification Criteria Checklist
                  </h3>
                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                    {completedChecksCount} / 3 Checked
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {CHECKLIST_ITEMS.map((item) => {
                    const checked = selectedApplication.checklist[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                          checked
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100/70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleChecklist(item.key)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#D9822B] focus:ring-[#D9822B]"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#0F172A]">
                              {item.label}
                            </span>
                            {checked && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                          </div>
                          <p className="text-xs text-slate-500">{item.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Conditional Request More Info Note Input */}
              {showInfoInput && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
                  <label
                    htmlFor="more-info-note"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#B45309]"
                  >
                    Request More Info Note
                  </label>
                  <textarea
                    id="more-info-note"
                    rows={3}
                    value={infoNoteDraft}
                    onChange={(e) => setInfoNoteDraft(e.target.value)}
                    placeholder="Specify missing credentials, unreadable certificate scans, or syllabus details needed..."
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#D9822B] focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                  />
                </div>
              )}

              {/* Conditional Rejection Reason Dropdown */}
              {showRejectControls && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-2">
                  <label
                    htmlFor="rejection-reason"
                    className="block text-xs font-semibold uppercase tracking-wider text-rose-700"
                  >
                    Rejection Reason
                  </label>
                  <select
                    id="rejection-reason"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-[#0F172A] focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  >
                    {REJECTION_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Drawer Footer Actions */}
            <div className="flex flex-col gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRequestMoreInfo}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  {showInfoInput ? 'Submit Info Request' : 'Request More Info'}
                </button>
                <button
                  type="button"
                  onClick={handleRejectApplication}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {showRejectControls ? 'Confirm Reject' : 'Reject Application'}
                </button>
              </div>

              <button
                type="button"
                onClick={handleApproveApplication}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
              >
                <BadgeCheck className="h-4 w-4" />
                Approve &amp; Grant Verified Badge
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default AdminVerificationsPage;
