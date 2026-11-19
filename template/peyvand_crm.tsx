import React, { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Kanban,
  Calendar as CalendarIcon,
  Send,
  BarChart3,
  Settings,
  Search,
  Plus,
  Bell,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  User,
  Phone,
  Mail,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  TrendingUp,
  Award,
  Percent,
  FileText,
  CheckSquare,
  MessageSquare,
  Trophy,
  XCircle,
  PhoneCall,
  ShieldAlert,
  Filter,
  Layers,
  CreditCard,
  Smartphone,
  SlidersHorizontal,
  Receipt,
  CalendarClock,
} from "lucide-react";

// ============================================================================
// 1. PERSIAN LOCALIZATION & FORMATTING UTILITIES
// ============================================================================
const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

function toPersianDigits(input: number | string): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

function toEnglishDigits(input: string): string {
  return input.replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)));
}

function formatMoney(amountToman: number, currency: "IRT" | "USD" = "IRT"): string {
  if (currency === "USD") {
    const usd = Math.round(amountToman / 65000);
    return `${toPersianDigits(usd.toLocaleString("en-US"))} دلار`;
  }
  return `${toPersianDigits(amountToman.toLocaleString("en-US"))} تومان`;
}

// ============================================================================
// 2. DOMAIN TYPES & INITIAL SEED DATA
// ============================================================================
type RouteId =
  | "dashboard"
  | "leads"
  | "customers"
  | "pipeline"
  | "calendar"
  | "campaigns"
  | "reporting"
  | "settings"
  | "login";

type UserRole = "مدیر سیستم" | "مدیر فروش" | "کارشناس فروش";

interface Lead {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  company: string;
  source: "وب‌سایت" | "نمایشگاه" | "اینستاگرام" | "معرفی" | "تبلیغات";
  priority: "فوری" | "بالا" | "متوسط" | "پایین";
  status: "جدید" | "تماس اولیه" | "واجد شرایط" | "رد شده";
  agent: string;
  agentInitials: string;
  createdAt: string;
}

interface Customer {
  id: string;
  type: "PERSON" | "COMPANY";
  fullName: string;
  roleTitle: string;
  phone: string;
  email: string;
  company: string;
  status: "فعال" | "ویژه VIP" | "در حال مذاکره";
  tags: string[];
  owner: string;
  ltv: number;
}

interface Deal {
  id: string;
  pipelineId: "sales" | "marketing" | "export";
  stageId: "initial" | "present" | "proforma" | "negotiation";
  title: string;
  customerId: string;
  customerName: string;
  companyName: string;
  amount: number;
  expectedCloseDate: string;
  rottenDays: number;
  maxAllowedDays: number;
  agentName: string;
  agentInitials: string;
  nextActivity: string;
  invoiceNumber: string;
}

interface TimelineActivity {
  id: string;
  customerId: string;
  type: "NOTE" | "CALL" | "SMS" | "STAGE";
  title: string;
  detail: string;
  meta?: string;
  agent: string;
  shamsiDateTime: string;
}

interface CalendarTask {
  id: string;
  title: string;
  type: "CALL" | "MEETING" | "FOLLOWUP" | "NOTE";
  relatedEntity: string;
  dayOfMonth: number;
  dueTime: string;
  smsReminder: boolean;
  completed: boolean;
  assignee: string;
}

interface CampaignItem {
  id: string;
  name: string;
  channel: "پیامک" | "ایمیل";
  provider: string;
  audienceCount: number;
  status: "پیش‌نویس" | "در صف" | "در حال ارسال" | "پایان یافته";
  progress: number;
  sentAt: string;
}

interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  widget?: "LEAD_CARD" | "PIPELINE_METRIC" | "APPROVAL_ACTION";
}

const INITIAL_LEADS: Lead[] = [
  {
    id: "LD-101",
    fullName: "امیرحسین رضایی",
    phone: "09123456789",
    email: "a.rezaei@novin-tech.ir",
    company: "گروه فناوری اطلاعات نوین",
    source: "وب‌سایت",
    priority: "فوری",
    status: "واجد شرایط",
    agent: "سارا احمدی",
    agentInitials: "سا",
    createdAt: "۱۴۰۳/۰۸/۲۴",
  },
  {
    id: "LD-102",
    fullName: "نگار شمس‌الدینی",
    phone: "09129876543",
    email: "n.shams@sepehr-co.ir",
    company: "بازرگانی سپهر تابان",
    source: "نمایشگاه",
    priority: "بالا",
    status: "تماس اولیه",
    agent: "آرش کاظمی",
    agentInitials: "آک",
    createdAt: "۱۴۰۳/۰۸/۲۳",
  },
  {
    id: "LD-103",
    fullName: "کیوان ملکی",
    phone: "09351112233",
    email: "k.maleki@radagency.ir",
    company: "آژانس دیجیتال مارکتینگ راد",
    source: "اینستاگرام",
    priority: "متوسط",
    status: "جدید",
    agent: "مهدی نوری",
    agentInitials: "من",
    createdAt: "۱۴۰۳/۰۸/۲۵",
  },
  {
    id: "LD-104",
    fullName: "بهرام رادمنش",
    phone: "09121119988",
    email: "b.rad@pars-holding.ir",
    company: "هلدینگ صنعتی پارس",
    source: "معرفی",
    priority: "فوری",
    status: "واجد شرایط",
    agent: "سارا احمدی",
    agentInitials: "سا",
    createdAt: "۱۴۰۳/۰۸/۲۲",
  },
  {
    id: "LD-105",
    fullName: "مهسا فرهادی",
    phone: "09194445566",
    email: "m.farhadi@ofogh-store.ir",
    company: "فروشگاه‌های زنجیره‌ای افق",
    source: "تبلیغات",
    priority: "پایین",
    status: "رد شده",
    agent: "مهدی نوری",
    agentInitials: "من",
    createdAt: "۱۴۰۳/۰۸/۱۸",
  },
];

const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: "CU-1",
    type: "PERSON",
    fullName: "امیرحسین رضایی",
    roleTitle: "مدیر ارشد فناوری اطلاعات",
    phone: "09123456789",
    email: "a.rezaei@novin-tech.ir",
    company: "گروه فناوری اطلاعات نوین",
    status: "ویژه VIP",
    tags: ["سازمانی", "قرارداد سالانه", "بوت‌کمپ فروش"],
    owner: "سارا احمدی",
    ltv: 1480000000,
  },
  {
    id: "CU-2",
    type: "PERSON",
    fullName: "نگار شمس‌الدینی",
    roleTitle: "مدیر بازرگانی و توسعه",
    phone: "09129876543",
    email: "n.shams@sepehr-co.ir",
    company: "بازرگانی سپهر تابان",
    status: "فعال",
    tags: ["نمایشگاه الکامپ", "پکیج طلایی"],
    owner: "آرش کاظمی",
    ltv: 840000000,
  },
  {
    id: "CU-3",
    type: "COMPANY",
    fullName: "هلدینگ صنعتی کاوه",
    roleTitle: "شرکت سهامی خاص • ۵۰۰+ پرسنل",
    phone: "02188776655",
    email: "procurement@kaveh-ind.ir",
    company: "هلدینگ صنعتی کاوه",
    status: "ویژه VIP",
    tags: ["مشتری کلیدی", "صنایع سنگین"],
    owner: "آرش کاظمی",
    ltv: 3250000000,
  },
  {
    id: "CU-4",
    type: "COMPANY",
    fullName: "آکادمی رشد تدبیر",
    roleTitle: "موسسه آموزشی و بوت‌کمپ تخصصی",
    phone: "02144332211",
    email: "info@tadbir-academy.ir",
    company: "آکادمی رشد تدبیر",
    status: "در حال مذاکره",
    tags: ["آموزشی", "اتوماسیون پیامک"],
    owner: "مهدی نوری",
    ltv: 650000000,
  },
];

const INITIAL_DEALS: Deal[] = [
  {
    id: "DL-1",
    pipelineId: "sales",
    stageId: "initial",
    title: "خرید اشتراک سالانه سازمانی ۵۰ کاربره",
    customerId: "CU-3",
    customerName: "دکتر مجید کاوه",
    companyName: "هلدینگ صنعتی کاوه",
    amount: 420000000,
    expectedCloseDate: "۱۴۰۳/۰۹/۱۰",
    rottenDays: 2,
    maxAllowedDays: 5,
    agentName: "سارا احمدی",
    agentInitials: "سا",
    nextActivity: "تماس پیگیری فردا ۱۰:۳۰",
    invoiceNumber: "PF-1403-881",
  },
  {
    id: "DL-2",
    pipelineId: "sales",
    stageId: "initial",
    title: "ماژول اتوماسیون بازاریابی و باشگاه مشتریان",
    customerId: "CU-2",
    customerName: "نگار شمس‌الدینی",
    companyName: "بازرگانی سپهر تابان",
    amount: 280000000,
    expectedCloseDate: "۱۴۰۳/۰۹/۱۴",
    rottenDays: 8,
    maxAllowedDays: 5,
    agentName: "آرش کاظمی",
    agentInitials: "آک",
    nextActivity: "جلسه آنلاین دوشنبه",
    invoiceNumber: "PF-1403-884",
  },
  {
    id: "DL-3",
    pipelineId: "sales",
    stageId: "present",
    title: "استقرار CRM اختصاصی بوت‌کمپ فروش",
    customerId: "CU-4",
    customerName: "مهندس سهراب تدبیر",
    companyName: "آکادمی رشد تدبیر",
    amount: 650000000,
    expectedCloseDate: "۱۴۰۳/۰۹/۰۵",
    rottenDays: 3,
    maxAllowedDays: 7,
    agentName: "مهدی نوری",
    agentInitials: "من",
    nextActivity: "ارائه دمو فنی امروز ۱۶:۰۰",
    invoiceNumber: "PF-1403-890",
  },
  {
    id: "DL-4",
    pipelineId: "sales",
    stageId: "proforma",
    title: "قرارداد پشتیبانی ویژه و مرکز تماس ابری",
    customerId: "CU-1",
    customerName: "امیرحسین رضایی",
    companyName: "گروه فناوری اطلاعات نوین",
    amount: 920000000,
    expectedCloseDate: "۱۴۰۳/۰۸/۳۰",
    rottenDays: 9,
    maxAllowedDays: 4,
    agentName: "سارا احمدی",
    agentInitials: "سا",
    nextActivity: "تایید نهایی پیش‌فاکتور",
    invoiceNumber: "PF-1403-895",
  },
  {
    id: "DL-5",
    pipelineId: "sales",
    stageId: "negotiation",
    title: "هوشمندسازی فرآیند فروش و هوش مصنوعی",
    customerId: "CU-1",
    customerName: "امیرحسین رضایی",
    companyName: "گروه فناوری اطلاعات نوین",
    amount: 1450000000,
    expectedCloseDate: "۱۴۰۳/۰۸/۲۹",
    rottenDays: 1,
    maxAllowedDays: 5,
    agentName: "آرش کاظمی",
    agentInitials: "آک",
    nextActivity: "امضای قرارداد حضوری",
    invoiceNumber: "PF-1403-902",
  },
  {
    id: "DL-6",
    pipelineId: "marketing",
    stageId: "initial",
    title: "کمپین لید جنریشن نمایشگاه پاییزه",
    customerId: "CU-2",
    customerName: "نگار شمس‌الدینی",
    companyName: "بازرگانی سپهر تابان",
    amount: 190000000,
    expectedCloseDate: "۱۴۰۳/۰۹/۲۰",
    rottenDays: 2,
    maxAllowedDays: 6,
    agentName: "مهدی نوری",
    agentInitials: "من",
    nextActivity: "ارسال پروپوزال",
    invoiceNumber: "PF-1403-910",
  },
  {
    id: "DL-7",
    pipelineId: "export",
    stageId: "negotiation",
    title: "قرارداد صادرات نرم‌افزار حوزه خلیج فارس",
    customerId: "CU-3",
    customerName: "دکتر مجید کاوه",
    companyName: "هلدینگ صنعتی کاوه",
    amount: 2600000000,
    expectedCloseDate: "۱۴۰۳/۱۰/۰۱",
    rottenDays: 2,
    maxAllowedDays: 10,
    agentName: "آرش کاظمی",
    agentInitials: "آک",
    nextActivity: "مذاکره ارزی",
    invoiceNumber: "PF-1403-918",
  },
];

const INITIAL_ACTIVITIES: TimelineActivity[] = [
  {
    id: "ACT-1",
    customerId: "CU-1",
    type: "CALL",
    title: "تماس تلفنی خروجی • نتیجه: موفق",
    detail: "گفتگو با مهندس رضایی درباره تعداد کاربران همزمان و توافق روی تخفیف ۱۰٪ قرارداد سالانه.",
    meta: "مدت تماس: ۱۴ دقیقه",
    agent: "سارا احمدی",
    shamsiDateTime: "۱۴۰۳/۰۸/۲۵ • ساعت ۱۱:۴۰",
  },
  {
    id: "ACT-2",
    customerId: "CU-1",
    type: "STAGE",
    title: "تغییر مرحله معامله به «مذاکره نهایی»",
    detail: "معامله «هوشمندسازی فرآیند فروش و هوش مصنوعی» از مرحله صدور پیش‌فاکتور منتقل شد.",
    agent: "آرش کاظمی",
    shamsiDateTime: "۱۴۰۳/۰۸/۲۴ • ساعت ۱۷:۱۵",
  },
  {
    id: "ACT-3",
    customerId: "CU-1",
    type: "SMS",
    title: "ارسال پیامک پیش‌فاکتور رسمی",
    detail: "سلام امیرحسین عزیز، پیش‌فاکتور شماره PF-1403-902 صادر و به ایمیل شما ارسال گردید. پیوند CRM",
    agent: "سیستم اتوماسیون",
    shamsiDateTime: "۱۴۰۳/۰۸/۲۳ • ساعت ۱۰:۰۵",
  },
  {
    id: "ACT-4",
    customerId: "CU-1",
    type: "NOTE",
    title: "یادداشت جلسه حضوری پرزنت",
    detail: "تیم فنی مشتری نیاز به اتصال وب‌سرویس پیامک کاوه‌نگار و گزارش‌گیری لحظه‌ای مدیران دارند.",
    agent: "سارا احمدی",
    shamsiDateTime: "۱۴۰۳/۰۸/۲۰ • ساعت ۱۴:۳۰",
  },
];

const INITIAL_TASKS: CalendarTask[] = [
  {
    id: "TSK-1",
    title: "تماس پیگیری پیش‌فاکتور با مهندس رضایی",
    type: "CALL",
    relatedEntity: "گروه فناوری اطلاعات نوین",
    dayOfMonth: 25,
    dueTime: "۱۰:۳۰",
    smsReminder: true,
    completed: false,
    assignee: "سارا احمدی",
  },
  {
    id: "TSK-2",
    title: "جلسه پرزنت آنلاین سامانه پیوند",
    type: "MEETING",
    relatedEntity: "آکادمی رشد تدبیر",
    dayOfMonth: 25,
    dueTime: "۱۵:۰۰",
    smsReminder: true,
    completed: false,
    assignee: "مهدی نوری",
  },
  {
    id: "TSK-3",
    title: "پیگیری قرارداد پشتیبانی سالانه",
    type: "FOLLOWUP",
    relatedEntity: "هلدینگ صنعتی کاوه",
    dayOfMonth: 27,
    dueTime: "۱۱:۰۰",
    smsReminder: false,
    completed: false,
    assignee: "آرش کاظمی",
  },
  {
    id: "TSK-4",
    title: "تکمیل صورت‌جلسه نیازسنجی مشتری",
    type: "NOTE",
    relatedEntity: "بازرگانی سپهر تابان",
    dayOfMonth: 22,
    dueTime: "۱۶:۴۵",
    smsReminder: false,
    completed: true,
    assignee: "آرش کاظمی",
  },
];

const INITIAL_CAMPAIGNS: CampaignItem[] = [
  {
    id: "CMP-1",
    name: "خوش‌آمدگویی سرنخ‌های نمایشگاه الکامپ",
    channel: "پیامک",
    provider: "کاوه‌نگار",
    audienceCount: 425,
    status: "در حال ارسال",
    progress: 78,
    sentAt: "۱۴۰۳/۰۸/۲۵ • ۰۹:۳۰",
  },
  {
    id: "CMP-2",
    name: "پیشنهاد تمدید اشتراک ویژه پاییز",
    channel: "ایمیل",
    provider: "سرویس ایمیل سازمانی",
    audienceCount: 180,
    status: "پایان یافته",
    progress: 100,
    sentAt: "۱۴۰۳/۰۸/۱۸ • ۱۲:۰۰",
  },
  {
    id: "CMP-3",
    name: "یادآوری وبینار آموزشی بوت‌کمپ فروش",
    channel: "پیامک",
    provider: "SMS.ir",
    audienceCount: 640,
    status: "در صف",
    progress: 15,
    sentAt: "۱۴۰۳/۰۸/۲۶ • ۰۸:۰۰",
  },
];

const LEADERBOARD_DATA = [
  {
    rank: 1,
    name: "آرش کاظمی",
    initials: "آک",
    role: "کارشناس ارشد فروش",
    wonAmount: 5420000000,
    dealsCount: 34,
    winRate: 76,
    activities: "۱۴۸ تماس • ۲۹ جلسه",
  },
  {
    rank: 2,
    name: "سارا احمدی",
    initials: "سا",
    role: "کارشناس فروش سازمانی",
    wonAmount: 4890000000,
    dealsCount: 29,
    winRate: 71,
    activities: "۱۳۲ تماس • ۲۴ جلسه",
  },
  {
    rank: 3,
    name: "مهدی نوری",
    initials: "من",
    role: "کارشناس فروش",
    wonAmount: 2940000000,
    dealsCount: 19,
    winRate: 58,
    activities: "۹۸ تماس • ۱۷ جلسه",
  },
];

// ============================================================================
// 3. MAIN APPLICATION COMPONENT (PEYVAND CRM v1.0)
// ============================================================================
export default function App() {
  // Navigation & Global Theme State
  const [route, setRoute] = useState<RouteId>("dashboard");
  const [darkMode, setDarkMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [role, setRole] = useState<UserRole>("مدیر فروش");
  const [globalSearch, setGlobalSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Header Popovers & Quick Add Modals
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Screen 1: OTP Login State
  const [loginStep, setLoginStep] = useState<"MOBILE" | "OTP">("MOBILE");
  const [mobileInput, setMobileInput] = useState("0912 345 6789");
  const [mobileError, setMobileError] = useState("");
  const [otpValues, setOtpValues] = useState<string[]>(["", "", "", "", ""]);
  const [countdown, setCountdown] = useState(119);
  const [pendingApprovalOpen, setPendingApprovalOpen] = useState(false);
  const otpBoxRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Screen 3: Dashboard Filters
  const [dateRangeFilter, setDateRangeFilter] = useState("این ماه");
  const [dashboardAgentFilter, setDashboardAgentFilter] = useState("همه کارشناسان");
  const [chartMode, setChartMode] = useState<"AREA" | "BAR">("AREA");

  // Screen 4: Leads Module State
  const [leads, setLeads] = useState<Lead[]>(INITIAL_LEADS);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [leadQuery, setLeadQuery] = useState("");
  const [leadStatus, setLeadStatus] = useState("همه");
  const [leadPriority, setLeadPriority] = useState("همه");
  const [leadSource, setLeadSource] = useState("همه");
  const [leadFormOpen, setLeadFormOpen] = useState(false);
  const [convertModalLead, setConvertModalLead] = useState<Lead | null>(null);
  const [openDealOnConvert, setOpenDealOnConvert] = useState(true);
  const [convertDealTitle, setConvertDealTitle] = useState("");
  const [convertDealAmount, setConvertDealAmount] = useState("380000000");
  const [convertDealStage, setConvertDealStage] = useState<Deal["stageId"]>("initial");

  // Screen 5: Customers & Profile State
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [customerTab, setCustomerTab] = useState<"PERSON" | "COMPANY">("PERSON");
  const [customerSearch, setCustomerSearch] = useState("");
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [activities, setActivities] = useState<TimelineActivity[]>(INITIAL_ACTIVITIES);
  const [activityComposerTab, setActivityComposerTab] = useState<
    "NOTE" | "CALL" | "TASK" | "SMS"
  >("NOTE");
  const [activityText, setActivityText] = useState("");
  const [callOutcome, setCallOutcome] = useState("موفق");
  const [callDuration, setCallDuration] = useState("۱۰");
  const [taskDueDate, setTaskDueDate] = useState("۱۴۰۳/۰۸/۲۸");
  const [taskSmsAlert, setTaskSmsAlert] = useState(true);
  const [smsTemplateChoice, setSmsTemplateChoice] = useState(
    "سلام {{نام}} عزیز، پیرو مذاکره انجام‌شده، جزئیات پیشنهاد ویژه پیوند CRM خدمت شما ارسال شد."
  );

  // Screen 6: Kanban Pipeline State
  const [deals, setDeals] = useState<Deal[]>(INITIAL_DEALS);
  const [selectedPipeline, setSelectedPipeline] = useState<"sales" | "marketing" | "export">(
    "sales"
  );
  const [currency, setCurrency] = useState<"IRT" | "USD">("IRT");
  const [pipelineAgentFilter, setPipelineAgentFilter] = useState("همه");
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [wonModalDeal, setWonModalDeal] = useState<Deal | null>(null);
  const [lostModalDeal, setLostModalDeal] = useState<Deal | null>(null);
  const [lostReason, setLostReason] = useState("قیمت بالا");
  const [lostNotes, setLostNotes] = useState("");
  const [detailSheetDeal, setDetailSheetDeal] = useState<Deal | null>(null);
  const [sheetNoteInput, setSheetNoteInput] = useState("");
  const [newDealDialogOpen, setNewDealDialogOpen] = useState(false);
  const [newDealStageDefault, setNewDealStageDefault] = useState<Deal["stageId"]>("initial");

  // Screen 7: Tasks & Calendar State
  const [tasks, setTasks] = useState<CalendarTask[]>(INITIAL_TASKS);
  const [calendarView, setCalendarView] = useState<"MONTH" | "WEEK" | "LIST">("MONTH");
  const [selectedShamsiDay, setSelectedShamsiDay] = useState<number>(25);
  const [enabledActivityTypes, setEnabledActivityTypes] = useState<
    Record<CalendarTask["type"], boolean>
  >({
    CALL: true,
    MEETING: true,
    FOLLOWUP: true,
    NOTE: true,
  });
  const [newTaskDialogOpen, setNewTaskDialogOpen] = useState(false);

  // Screen 8: Campaigns State
  const [campaigns, setCampaigns] = useState<CampaignItem[]>(INITIAL_CAMPAIGNS);
  const [campaignMode, setCampaignMode] = useState<"LIST" | "WIZARD">("LIST");
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [cmpName, setCmpName] = useState("کمپین پاییزه ویژه مشتریان راکد");
  const [cmpChannel, setCmpChannel] = useState<"پیامک" | "ایمیل">("پیامک");
  const [cmpProvider, setCmpProvider] = useState("کاوه‌نگار");
  const [cmpTargetType, setCmpTargetType] = useState("سرنخ‌ها و مشتریان");
  const [cmpSourceFilter, setCmpSourceFilter] = useState("همه منابع");
  const [cmpStatusFilter, setCmpStatusFilter] = useState("واجد شرایط");
  const [cmpAgentFilter, setCmpAgentFilter] = useState("همه کارشناسان");
  const [cmpBody, setCmpBody] = useState(
    "سلام {{نام}} عزیز از شرکت {{شرکت}}، کارشناس شما {{نام_کارشناس}} یک پیشنهاد ویژه برایتان فعال کرده است."
  );
  const [cmpSubmitting, setCmpSubmitting] = useState(false);

  // Screen 9: Generative UI AI Assistant Drawer State
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiApprovalDone, setAiApprovalDone] = useState(false);
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([
    {
      id: "ai-1",
      role: "assistant",
      text: "سلام آرش عزیز! من دستیار هوشمند پیوند CRM هستم. وضعیت سرنخ‌های فوری و پایپ‌لاین فروش امروز را برایت آماده کرده‌ام:",
    },
    {
      id: "ai-2",
      role: "assistant",
      text: "این سرنخ‌ها نیاز به پیگیری فوری دارند:",
      widget: "LEAD_CARD",
    },
    {
      id: "ai-3",
      role: "assistant",
      text: "خلاصه وضعیت پایپ‌لاین فروش این هفته به تفکیک مراحل:",
      widget: "PIPELINE_METRIC",
    },
    {
      id: "ai-4",
      role: "assistant",
      text: "برای ۵۰ مشتری راکد پیامک تخفیف آماده کردم، ارسال شود؟",
      widget: "APPROVAL_ACTION",
    },
  ]);

  // Toast helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // Global Keyboard Shortcuts: Ctrl+K (Search) & Ctrl+J (AI Assistant)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAiOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // OTP Countdown Timer
  useEffect(() => {
    if (route !== "login" || loginStep !== "OTP" || countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [route, loginStep, countdown]);

  // Navigation Definition (Screen 2 Spec)
  const SIDEBAR_LINKS: {
    id: RouteId;
    label: string;
    icon: React.ElementType;
    badge?: string;
  }[] = [
    { id: "dashboard", label: "داشبورد و شاخص‌ها", icon: LayoutDashboard },
    {
      id: "leads",
      label: "سرنخ‌ها / Leads",
      icon: UserPlus,
      badge: toPersianDigits(leads.length),
    },
    { id: "customers", label: "مخاطبین و شرکت‌ها", icon: Users },
    {
      id: "pipeline",
      label: "پایپ‌لاین معاملات / کاریز",
      icon: Kanban,
      badge: toPersianDigits(deals.length),
    },
    { id: "calendar", label: "تقویم و فعالیت‌ها", icon: CalendarIcon },
    { id: "campaigns", label: "کمپین‌های پیامک و ایمیل", icon: Send },
    { id: "reporting", label: "تحلیل و گزارشات", icon: BarChart3 },
    { id: "settings", label: "تنظیمات و دسترسی‌ها", icon: Settings },
  ];

  // Computed Audience Count for Campaign Wizard
  const computedAudienceCount =
    (cmpTargetType === "سرنخ‌ها و مشتریان" ? 425 : 240) -
    (cmpSourceFilter === "همه منابع" ? 0 : 110) -
    (cmpAgentFilter === "همه کارشناسان" ? 0 : 85);

  const smsPagesCount = Math.max(1, Math.ceil(cmpBody.length / 70));

  // ==========================================================================
  // SCREEN 1: AUTHENTICATION & PASSWORDLESS OTP LOGIN (/login)
  // ==========================================================================
  if (route === "login") {
    const formattedTimer = `${toPersianDigits(
      String(Math.floor(countdown / 60)).padStart(2, "0")
    )}:${toPersianDigits(String(countdown % 60).padStart(2, "0"))}`;

    return (
      <div className={darkMode ? "dark" : ""} dir="rtl" lang="fa">
        <ThemeStyles />
        <div className="min-h-screen w-full bg-background text-foreground font-vazirmatn flex items-center justify-center p-4 relative overflow-hidden">
          {/* Subtle Semantic Grid Pattern */}
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(hsl(var(--border)) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          <div className="relative z-10 w-full max-w-md rounded-3xl border border-border bg-card shadow-lg overflow-hidden">
            {/* CardHeader */}
            <div className="p-6 sm:p-8 pb-4 text-center space-y-3">
              <div className="mx-auto inline-flex items-center gap-2.5">
                <div className="h-11 w-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-xl shadow-sm">
                  پ
                </div>
                <div className="text-start">
                  <span className="block text-xl font-black tracking-tight text-foreground">
                    پیوند CRM
                  </span>
                  <span className="block text-[11px] font-medium text-muted-foreground">
                    نسل جدید مدیریت فروش و ارتباط با مشتریان
                  </span>
                </div>
              </div>

              <div className="pt-2 space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
                  ورود به سامانه CRM پیوند
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {loginStep === "MOBILE"
                    ? "شماره موبایل خود را جهت دریافت کد یک‌بار مصرف وارد کنید"
                    : `کد تایید ۵ رقمی ارسال‌شده به شماره ${toPersianDigits(
                        mobileInput
                      )} را وارد کنید`}
                </p>
              </div>
            </div>

            {/* CardContent */}
            <div className="px-6 sm:px-8 py-4 space-y-5">
              {loginStep === "MOBILE" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleanDigits = toEnglishDigits(mobileInput).replace(/\s+/g, "");
                    if (!/^09[0-9]{9}$/.test(cleanDigits)) {
                      setMobileError("لطفاً شماره موبایل ۱۱ رقمی معتبر با شروع ۰۹ وارد نمایید.");
                      return;
                    }
                    setMobileError("");
                    setOtpValues(["", "", "", "", ""]);
                    setCountdown(119);
                    setLoginStep("OTP");
                  }}
                  className="space-y-5"
                >
                  <div className="space-y-2 text-start">
                    <label
                      htmlFor="peyvand-mobile"
                      className="block text-xs font-bold text-foreground"
                    >
                      شماره تلفن همراه
                    </label>
                    <div className="relative">
                      <Smartphone className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        id="peyvand-mobile"
                        type="tel"
                        dir="ltr"
                        value={toPersianDigits(mobileInput)}
                        onChange={(e) => setMobileInput(e.target.value)}
                        placeholder="09xx xxx xxxx"
                        className="h-12 w-full rounded-2xl border border-input bg-muted/40 ps-10 pe-4 text-center text-base font-bold tracking-wider text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    {mobileError && (
                      <p role="alert" className="text-xs font-bold text-rose-600">
                        {mobileError}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground font-bold text-sm hover:opacity-95 transition-opacity"
                  >
                    دریافت کد تایید
                  </button>
                </form>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      کد تایید ۵ رقمی
                    </span>
                    <button
                      type="button"
                      onClick={() => setLoginStep("MOBILE")}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-foreground hover:bg-muted transition-colors"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      ویرایش شماره
                    </button>
                  </div>

                  {/* 5-cell OTP Input Boxes */}
                  <div
                    className="flex items-center justify-between gap-2"
                    dir="ltr"
                    role="group"
                    aria-label="کد تایید پنج رقمی"
                  >
                    {otpValues.map((val, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpBoxRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={val ? toPersianDigits(val) : ""}
                        onChange={(e) => {
                          const digit = toEnglishDigits(e.target.value)
                            .replace(/[^0-9]/g, "")
                            .slice(-1);
                          const copy = [...otpValues];
                          copy[idx] = digit;
                          setOtpValues(copy);
                          if (digit && idx < 4) {
                            otpBoxRefs.current[idx + 1]?.focus();
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Backspace" && !otpValues[idx] && idx > 0) {
                            otpBoxRefs.current[idx - 1]?.focus();
                          }
                        }}
                        className="h-14 w-12 sm:w-14 rounded-2xl border border-input bg-muted/50 text-center text-xl font-black text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    ))}
                  </div>

                  {/* Countdown Badge & Resend Button */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full border border-border px-3 py-1 text-xs font-bold text-foreground">
                      {formattedTimer} تا ارسال مجدد
                    </span>

                    <div className="flex items-center gap-1.5">
                      {countdown > 0 && (
                        <button
                          type="button"
                          onClick={() => setCountdown(0)}
                          className="text-[11px] text-muted-foreground underline hover:text-foreground"
                        >
                          اتمام تایمر
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={countdown > 0}
                        onClick={() => setCountdown(119)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        ارسال مجدد کد
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRoute("dashboard");
                        showToast("خوش آمدید! ورود به سامانه پیوند CRM با موفقیت انجام شد.");
                      }}
                      className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 hover:opacity-95"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      تایید و ورود به سیستم
                    </button>

                    <button
                      type="button"
                      onClick={() => setPendingApprovalOpen(true)}
                      className="w-full min-h-[42px] rounded-full border border-border bg-muted/40 text-xs font-bold text-muted-foreground hover:text-foreground"
                    >
                      شبیه‌سازی ورود کاربر جدید (در انتظار تایید مدیر)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* CardFooter */}
            <div className="px-6 sm:px-8 py-4 bg-muted/40 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
              <span>پیوند CRM v1.0 • رمزنگاری TLS</span>
              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="inline-flex items-center gap-1 font-bold text-foreground"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {darkMode ? "حالت روز" : "حالت شب"}
              </button>
            </div>
          </div>

          {/* Pending Approval Alert Dialog */}
          {pendingApprovalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
              <div
                role="alertdialog"
                aria-modal="true"
                className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-xl text-center space-y-4"
              >
                <div className="mx-auto h-12 w-12 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <Clock className="h-6 w-6" />
                </div>
                <h2 className="text-base font-extrabold text-foreground">
                  در انتظار تایید مدیریت سیستم
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  حساب کاربری شما پس از تایید مدیر فعال خواهد شد
                </p>
                <button
                  type="button"
                  onClick={() => setPendingApprovalOpen(false)}
                  className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-xs font-bold"
                >
                  متوجه شدم
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================================================
  // SCREEN 2: RESPONSIVE GLOBAL APP SHELL + ALL AUTHENTICATED SCREENS
  // ==========================================================================
  return (
    <div className={darkMode ? "dark" : ""} dir="rtl" lang="fa">
      <ThemeStyles />
      <div className="min-h-screen bg-background text-foreground font-vazirmatn flex">
        {/* --------------------------------------------------------------------
            DESKTOP SIDEBAR (hidden lg:flex)
        -------------------------------------------------------------------- */}
        <aside
          aria-label="منوی ناوبری اصلی"
          className="hidden lg:flex flex-col justify-between w-72 shrink-0 border-e border-border bg-card px-5 py-6"
        >
          <div className="space-y-7">
            {/* Peyvand Brand Logo & Version Badge */}
            <div className="flex items-center justify-between px-2">
              <button
                onClick={() => setRoute("dashboard")}
                className="flex items-center gap-3 text-start"
              >
                <div className="h-10 w-10 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-lg shadow-sm">
                  پ
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-black text-foreground">پیوند</span>
                    <span className="rounded-full bg-accent text-accent-foreground px-2 py-0.5 text-[10px] font-extrabold">
                      پیوند CRM v1.0
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">بوت‌کمپ فروش هوشمند</p>
                </div>
              </button>
            </div>

            {/* 8 Navigation Menu Items */}
            <nav className="space-y-1.5">
              {SIDEBAR_LINKS.map((item) => {
                const Icon = item.icon;
                const isActive = route === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setRoute(item.id);
                      if (item.id === "customers") setActiveCustomerId(null);
                    }}
                    className={`w-full flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                      isActive
                        ? "bg-accent text-accent-foreground border-s-4 border-primary shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-foreground"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Area: Mini Storage/Plan Usage Progress + User Quick-Profile Pill */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="rounded-2xl bg-muted/60 p-3.5 space-y-2 border border-border">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-foreground">اعتبار پیامک و فضای ابری</span>
                <span className="font-extrabold text-foreground">{toPersianDigits(74)}٪</span>
              </div>
              <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                <div className="h-full w-[74%] rounded-full bg-primary transition-all" />
              </div>
              <p className="text-[10px] text-muted-foreground">
                {toPersianDigits("7,400")} از {toPersianDigits("10,000")} پیامک سازمانی مصرف شده
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-2.5">
              <div className="relative shrink-0">
                <div className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-extrabold">
                  آک
                </div>
                <span className="absolute bottom-0 start-0 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-card" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-foreground truncate">آرش کاظمی</p>
                <p className="text-[11px] text-muted-foreground truncate">{role}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* --------------------------------------------------------------------
            MOBILE NAVIGATION SHEET (lg:hidden)
        -------------------------------------------------------------------- */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-background/80 backdrop-blur-sm"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-10 w-72 max-w-[85vw] bg-card h-full border-e border-border p-5 flex flex-col justify-between shadow-2xl">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black">
                      پ
                    </div>
                    <span className="font-black text-base text-foreground">پیوند CRM v1.0</span>
                  </div>
                  <button
                    onClick={() => setMobileDrawerOpen(false)}
                    aria-label="بستن منو"
                    className="h-10 w-10 rounded-full bg-muted flex items-center justify-center"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <nav className="space-y-1.5">
                  {SIDEBAR_LINKS.map((item) => {
                    const Icon = item.icon;
                    const isActive = route === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setRoute(item.id);
                          setMobileDrawerOpen(false);
                        }}
                        className={`w-full flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-2xl text-xs font-bold ${
                          isActive
                            ? "bg-accent text-accent-foreground border-s-4 border-primary"
                            : "text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="rounded-2xl bg-muted/60 p-3 space-y-1.5 border border-border">
                <div className="flex justify-between text-[11px] font-bold">
                  <span>پلن سازمانی پیوند</span>
                  <span>{toPersianDigits(74)}٪</span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div className="h-full w-[74%] rounded-full bg-primary" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --------------------------------------------------------------------
            MAIN WORKSPACE CONTAINER
        -------------------------------------------------------------------- */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar */}
          <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md px-4 sm:px-8 py-3.5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Mobile Top Bar Row */}
              <div className="flex items-center justify-between lg:hidden">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black">
                    پ
                  </div>
                  <span className="font-black text-base text-foreground">پیوند CRM</span>
                </div>

                <button
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="باز کردن منوی ناوبری"
                  className="h-11 w-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </div>

              {/* Quick Search Bar with Ctrl + K Badge */}
              <div className="relative w-full lg:max-w-md">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="جستجوی سریع سرنخ، مشتری، معامله..."
                  aria-label="جستجوی سراسری"
                  className="h-11 w-full rounded-full border border-input bg-muted/50 ps-10 pe-16 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <kbd className="pointer-events-none hidden sm:inline-flex absolute end-3 top-1/2 -translate-y-1/2 items-center rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                  Ctrl + K
                </kbd>
              </div>

              {/* Header Right/End Actions */}
              <div className="flex items-center justify-between sm:justify-end gap-2">
                {/* Quick Add (+) Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setQuickAddOpen(!quickAddOpen)}
                    className="min-h-[44px] rounded-full bg-primary text-primary-foreground px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:opacity-95"
                  >
                    <Plus className="h-4 w-4" />
                    <span>افزودن سریع</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                  </button>

                  {quickAddOpen && (
                    <div className="absolute start-0 mt-2 w-48 rounded-2xl border border-border bg-popover p-1.5 shadow-xl z-50 space-y-1">
                      {[
                        {
                          label: "+ معامله جدید",
                          action: () => {
                            setRoute("pipeline");
                            setNewDealDialogOpen(true);
                          },
                        },
                        {
                          label: "+ سرنخ جدید",
                          action: () => {
                            setRoute("leads");
                            setLeadFormOpen(true);
                          },
                        },
                        {
                          label: "+ مخاطب جدید",
                          action: () => {
                            setRoute("customers");
                            showToast("فرم ثبت مخاطب جدید آماده است.");
                          },
                        },
                        {
                          label: "+ ثبت فعالیت",
                          action: () => {
                            setRoute("calendar");
                            setNewTaskDialogOpen(true);
                          },
                        },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          onClick={() => {
                            setQuickAddOpen(false);
                            opt.action();
                          }}
                          className="w-full text-start rounded-xl px-3 py-2.5 text-xs font-bold text-popover-foreground hover:bg-muted transition-colors"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notification Bell Popover */}
                <div className="relative">
                  <button
                    onClick={() => setNotifOpen(!notifOpen)}
                    aria-label="اعلان‌ها"
                    className="relative h-11 w-11 rounded-full border border-border bg-muted/50 hover:bg-muted flex items-center justify-center text-foreground"
                  >
                    <Bell className="h-4 w-4" />
                    <span className="absolute -top-0.5 -start-0.5 h-5 w-5 rounded-full bg-rose-500/10 text-rose-600 text-[10px] font-extrabold flex items-center justify-center">
                      {toPersianDigits(3)}
                    </span>
                  </button>

                  {notifOpen && (
                    <div className="absolute end-0 mt-2 w-80 rounded-2xl border border-border bg-popover p-4 shadow-xl z-50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm">اعلان‌ها و یادآورها</span>
                        <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-bold">
                          {toPersianDigits(3)} خوانده‌نشده
                        </span>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="rounded-xl bg-muted/60 p-3 space-y-1">
                          <p className="font-bold text-foreground">
                            سررسید تماس با مهندس رضایی (۱۰:۳۰)
                          </p>
                          <p className="text-muted-foreground">گروه فناوری اطلاعات نوین</p>
                        </div>
                        <div className="rounded-xl bg-muted/60 p-3 space-y-1">
                          <p className="font-bold text-foreground">
                            هشدار معامله راکد (۹ روز توقف)
                          </p>
                          <p className="text-muted-foreground">
                            قرارداد پشتیبانی ویژه و مرکز تماس ابری
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Dark Mode Toggle */}
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  aria-label="تغییر حالت شب و روز"
                  className="h-11 w-11 rounded-full border border-border bg-muted/50 hover:bg-muted flex items-center justify-center text-foreground"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                {/* User Profile Menu */}
                <div className="relative">
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="min-h-[44px] flex items-center gap-2.5 rounded-full border border-border bg-card ps-2 pe-3.5 py-1.5 hover:bg-muted/50 transition-colors"
                  >
                    <div className="relative">
                      <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-extrabold">
                        آک
                      </div>
                      <span className="absolute bottom-0 start-0 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-card" />
                    </div>
                    <div className="hidden sm:block text-start">
                      <p className="text-xs font-extrabold text-foreground leading-none">
                        آرش کاظمی
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">{role}</p>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute end-0 mt-2 w-56 rounded-2xl border border-border bg-popover p-2 shadow-xl z-50 space-y-1">
                      <p className="px-3 py-1 text-[10px] font-bold text-muted-foreground">
                        تغییر سطح دسترسی (پیش‌نمایش نقش‌ها)
                      </p>
                      {(["مدیر سیستم", "مدیر فروش", "کارشناس فروش"] as UserRole[]).map((r) => (
                        <button
                          key={r}
                          onClick={() => {
                            setRole(r);
                            setUserMenuOpen(false);
                            showToast(`نقش کاربری به «${r}» تغییر یافت.`);
                          }}
                          className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold hover:bg-muted text-start"
                        >
                          <span>{r}</span>
                          {role === r && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                        </button>
                      ))}
                      <div className="my-1 border-t border-border" />
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          setRoute("settings");
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-muted text-start"
                      >
                        <User className="h-3.5 w-3.5" />
                        <span>پروفایل کاربری</span>
                      </button>
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          setRoute("login");
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-500/10 text-start"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>خروج از حساب</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Toast Feedback Banner */}
          {toastMessage && (
            <div
              role="status"
              className="mx-4 sm:mx-8 mt-4 rounded-2xl border border-border bg-primary text-primary-foreground px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between shadow-md"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{toastMessage}</span>
              </div>
              <button onClick={() => setToastMessage(null)} aria-label="بستن پیام">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* ==================================================================
              MAIN PAGE VIEWPORT
          ================================================================== */}
          <main className="flex-1 p-4 sm:p-8 space-y-6 overflow-x-hidden">
            {/* ----------------------------------------------------------------
                SCREEN 3: EXECUTIVE ANALYTICS DASHBOARD (/ & /reporting)
            ---------------------------------------------------------------- */}
            {(route === "dashboard" || route === "reporting") && (
              <div className="space-y-6">
                {/* Date & Team Filter Bar */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                      {route === "reporting"
                        ? "تحلیل پیشرفته و گزارشات عملکرد"
                        : "داشبورد مدیریتی و شاخص‌های کلیدی"}
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      نمای یکپارچه عملکرد فروش، نرخ تبدیل سرنخ‌ها و بهره‌وری تیم بوت‌کمپ
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={dateRangeFilter}
                      onChange={(e) => setDateRangeFilter(e.target.value)}
                      aria-label="بازه زمانی گزارش"
                      className="h-11 rounded-full border border-input bg-card px-4 text-xs font-bold text-foreground"
                    >
                      <option value="امروز">امروز</option>
                      <option value="این هفته">این هفته</option>
                      <option value="این ماه">این ماه</option>
                      <option value="۳ ماهه اخیر">۳ ماهه اخیر</option>
                    </select>

                    {role !== "کارشناس فروش" && (
                      <select
                        value={dashboardAgentFilter}
                        onChange={(e) => setDashboardAgentFilter(e.target.value)}
                        aria-label="فیلتر کارشناس فروش"
                        className="h-11 rounded-full border border-input bg-card px-4 text-xs font-bold text-foreground"
                      >
                        <option value="همه کارشناسان">همه کارشناسان</option>
                        <option value="آرش کاظمی">آرش کاظمی</option>
                        <option value="سارا احمدی">سارا احمدی</option>
                        <option value="مهدی نوری">مهدی نوری</option>
                      </select>
                    )}
                  </div>
                </div>

                {/* 4 KPI Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {/* KPI 1 */}
                  <div className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">
                        مجموع درآمد محقق‌شده
                      </span>
                      <div className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center">
                        <TrendingUp className="h-4 w-4 text-foreground" />
                      </div>
                    </div>
                    <p className="text-lg sm:text-xl font-black text-foreground">
                      {toPersianDigits("13,250,000,000")} تومان
                    </p>
                    <span className="inline-flex items-center rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-bold">
                      +{toPersianDigits(12)}٪ نسبت به ماه قبل
                    </span>
                  </div>

                  {/* KPI 2 */}
                  <div className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">
                        معاملات موفق (Won Deals)
                      </span>
                      <div className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center">
                        <Award className="h-4 w-4 text-foreground" />
                      </div>
                    </div>
                    <p className="text-lg sm:text-xl font-black text-foreground">
                      {toPersianDigits(82)} معامله موفق
                    </p>
                    <span className="inline-flex items-center rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-bold">
                      {toPersianDigits(68)}٪ از کل پایپ‌لاین فعال
                    </span>
                  </div>

                  {/* KPI 3 */}
                  <div className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">
                        نرخ تبدیل سرنخ به معامله
                      </span>
                      <div className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center">
                        <Percent className="h-4 w-4 text-foreground" />
                      </div>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-lg sm:text-xl font-black text-foreground">
                        {toPersianDigits("34.8")}٪
                      </p>
                      <span className="text-[11px] font-bold text-emerald-600">
                        +{toPersianDigits("4.2")}٪ رشد
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div className="h-full w-[35%] rounded-full bg-primary" />
                    </div>
                  </div>

                  {/* KPI 4 */}
                  <div className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">
                        میانگین چرخه بسته شدن معامله
                      </span>
                      <div className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center">
                        <Clock className="h-4 w-4 text-foreground" />
                      </div>
                    </div>
                    <p className="text-lg sm:text-xl font-black text-foreground">
                      {toPersianDigits(14)} روز
                    </p>
                    <span className="inline-flex items-center rounded-full bg-amber-500/10 text-amber-600 px-2.5 py-0.5 text-[11px] font-bold">
                      {toPersianDigits(3)} روز سریع‌تر از هدف تیم
                    </span>
                  </div>
                </div>

                {/* Middle Visual Charts (2 Columns on Desktop) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Chart 1: روند فروش ماهانه */}
                  <div className="lg:col-span-7 rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                          روند فروش ماهانه ({dateRangeFilter})
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          درآمد محقق‌شده به تفکیک ماه‌های شمسی (میلیون تومان)
                        </p>
                      </div>

                      <div className="inline-flex rounded-full bg-muted p-1 border border-border">
                        <button
                          onClick={() => setChartMode("AREA")}
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            chartMode === "AREA"
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground"
                          }`}
                        >
                          نمودار مساحتی
                        </button>
                        <button
                          onClick={() => setChartMode("BAR")}
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            chartMode === "BAR"
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground"
                          }`}
                        >
                          نمودار ستونی
                        </button>
                      </div>
                    </div>

                    {chartMode === "AREA" ? (
                      <div className="space-y-3">
                        <div className="relative h-56 w-full">
                          <svg viewBox="0 0 600 200" className="w-full h-full overflow-visible">
                            <defs>
                              <linearGradient id="peyvandArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="currentColor" stopOpacity="0.2" />
                                <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>
                            {[40, 80, 120, 160].map((y) => (
                              <line
                                key={y}
                                x1="20"
                                y1={y}
                                x2="580"
                                y2={y}
                                className="stroke-border"
                                strokeDasharray="3 3"
                              />
                            ))}
                            <path
                              d="M 30 150 L 110 120 L 190 130 L 270 80 L 350 95 L 430 45 L 510 60 L 570 30 L 570 180 L 30 180 Z"
                              fill="url(#peyvandArea)"
                              className="text-foreground"
                            />
                            <path
                              d="M 30 150 L 110 120 L 190 130 L 270 80 L 350 95 L 430 45 L 510 60 L 570 30"
                              fill="none"
                              className="stroke-foreground"
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                            <circle
                              cx="430"
                              cy="45"
                              r="5"
                              className="fill-card stroke-foreground"
                              strokeWidth="2.5"
                            />
                          </svg>
                          <div className="absolute top-2 end-[22%] rounded-xl border border-border bg-muted px-3 py-1 text-xs font-extrabold text-foreground shadow-sm">
                            ۴,۸۵۰ میلیون تومان
                          </div>
                        </div>
                        <div className="grid grid-cols-8 text-center text-[11px] font-medium text-muted-foreground">
                          {[
                            "فروردین",
                            "اردیبهشت",
                            "خرداد",
                            "تیر",
                            "مرداد",
                            "شهریور",
                            "مهر",
                            "آبان",
                          ].map((m) => (
                            <span key={m}>{m}</span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="h-60 flex items-end justify-between gap-3 pt-6 px-2">
                        {[
                          { m: "فروردین", h: 42, val: "۱,۸۰۰ م" },
                          { m: "اردیبهشت", h: 55, val: "۲,۴۰۰ م" },
                          { m: "خرداد", h: 48, val: "۲,۱۰۰ م" },
                          { m: "تیر", h: 72, val: "۳,۲۰۰ م" },
                          { m: "مرداد", h: 66, val: "۲,۹۵۰ م" },
                          { m: "شهریور", h: 92, val: "۴,۸۵۰ م" },
                          { m: "مهر", h: 80, val: "۴,۱۰۰ م" },
                          { m: "آبان", h: 98, val: "۵,۲۵۰ م" },
                        ].map((bar) => (
                          <div
                            key={bar.m}
                            className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                          >
                            <span className="text-[10px] font-bold text-muted-foreground">
                              {bar.val}
                            </span>
                            <div
                              style={{ height: `${bar.h}%` }}
                              className="w-full max-w-[38px] rounded-t-xl bg-primary hover:opacity-85 transition-all"
                            />
                            <span className="text-[11px] text-muted-foreground">{bar.m}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Chart 2: قیف تبدیل پایپ‌لاین (Sales Funnel) */}
                  <div className="lg:col-span-5 rounded-3xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between space-y-5">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                        قیف تبدیل پایپ‌لاین (Sales Funnel)
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        نرخ ریزش و تبدیل سرنخ‌ها در هر مرحله کاریز فروش
                      </p>
                    </div>

                    <div className="space-y-3.5">
                      {[
                        { stage: "سرنخ‌های ورودی", count: 420, pct: 100 },
                        { stage: "تماس اولیه موفق", count: 295, pct: 70 },
                        { stage: "جلسه پرزنت و دمو", count: 184, pct: 44 },
                        { stage: "صدور پیش‌فاکتور", count: 118, pct: 28 },
                        { stage: "معامله موفق (Won)", count: 82, pct: 20 },
                      ].map((step) => (
                        <div key={step.stage} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-foreground">{step.stage}</span>
                            <span className="text-muted-foreground">
                              {toPersianDigits(step.count)} مورد ({toPersianDigits(step.pct)}٪)
                            </span>
                          </div>
                          <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              style={{ width: `${step.pct}%` }}
                              className="h-full rounded-full bg-primary transition-all duration-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-muted/60 p-3.5 border border-border text-xs text-muted-foreground">
                      بیشترین نرخ تبدیل در مرحله <strong className="text-foreground">«صدور پیش‌فاکتور به معامله موفق»</strong> با{" "}
                      <strong className="text-emerald-600">{toPersianDigits("69.4")}٪</strong> ثبت شده است.
                    </div>
                  </div>
                </div>

                {/* Agent Scorecard / Leaderboard Table (Manager Only) */}
                {role !== "کارشناس فروش" ? (
                  <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                          جدول رتبه‌بندی کارشناسان فروش (Leaderboard)
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          مخصوص مدیران فروش و مدیر سیستم • ارزیابی شاخص‌های کلیدی عملکرد
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-3 py-1 text-xs font-bold">
                        عملکرد تیم: عالی
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border text-xs text-muted-foreground">
                            <th className="py-3 px-4 text-start">رتبه</th>
                            <th className="py-3 px-4 text-start">نام کارشناس فروش</th>
                            <th className="py-3 px-4 text-start">مبلغ معاملات موفق (تومان)</th>
                            <th className="py-3 px-4 text-start">تعداد معاملات</th>
                            <th className="py-3 px-4 text-start">نرخ بستن معامله (%)</th>
                            <th className="py-3 px-4 text-end">فعالیت‌های انجام‌شده</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {LEADERBOARD_DATA.filter(
                            (ag) =>
                              dashboardAgentFilter === "همه کارشناسان" ||
                              ag.name === dashboardAgentFilter
                          ).map((ag) => (
                            <tr key={ag.rank} className="hover:bg-muted/30">
                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${
                                    ag.rank === 1
                                      ? "bg-amber-500/10 text-amber-600"
                                      : "bg-muted text-foreground"
                                  }`}
                                >
                                  {toPersianDigits(ag.rank)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="h-9 w-9 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center text-xs font-extrabold">
                                    {ag.initials}
                                  </div>
                                  <div>
                                    <p className="font-bold text-foreground">{ag.name}</p>
                                    <p className="text-[11px] text-muted-foreground">{ag.role}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-extrabold text-foreground">
                                {formatMoney(ag.wonAmount, "IRT")}
                              </td>
                              <td className="py-3.5 px-4 font-bold">
                                {toPersianDigits(ag.dealsCount)} معامله
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2 max-w-[140px]">
                                  <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                                    <div
                                      style={{ width: `${ag.winRate}%` }}
                                      className="h-full rounded-full bg-primary"
                                    />
                                  </div>
                                  <span className="text-xs font-extrabold">
                                    {toPersianDigits(ag.winRate)}٪
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-end text-xs font-semibold text-muted-foreground">
                                {ag.activities}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-border bg-card p-5 text-xs text-muted-foreground flex items-center justify-between">
                    <span>
                      جدول رتبه‌بندی کارشناسان فقط در دسترسی «مدیر فروش» یا «مدیر سیستم» نمایش داده می‌شود.
                    </span>
                    <button
                      onClick={() => setRole("مدیر فروش")}
                      className="rounded-full bg-primary text-primary-foreground px-4 py-2 font-bold"
                    >
                      تغییر نقش به مدیر فروش
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ----------------------------------------------------------------
                SCREEN 4: LEADS MANAGEMENT MODULE (/leads)
            ---------------------------------------------------------------- */}
            {route === "leads" && (
              <div className="space-y-6">
                {/* Header + Top Quick Stats Bar (4 Pills) */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                      مدیریت سرنخ‌ها (Leads)
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      ثبت، اولویت‌بندی و تبدیل یکپارچه سرنخ‌های بازاریابی به مشتریان
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { label: "کل سرنخ‌ها", count: leads.length, tone: "bg-card border-border" },
                      {
                        label: "سرنخ‌های جدید",
                        count: leads.filter((l) => l.status === "جدید").length,
                        tone: "bg-amber-500/10 text-amber-600 border-transparent",
                      },
                      {
                        label: "تماس‌گرفته",
                        count: leads.filter((l) => l.status === "تماس اولیه").length,
                        tone: "bg-sky-500/10 text-sky-600 border-transparent",
                      },
                      {
                        label: "واجد شرایط",
                        count: leads.filter((l) => l.status === "واجد شرایط").length,
                        tone: "bg-emerald-500/10 text-emerald-600 border-transparent",
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-bold flex items-center gap-2 ${stat.tone}`}
                      >
                        <span>{stat.label}:</span>
                        <span className="font-black">{toPersianDigits(stat.count)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Search & Filter Toolbar */}
                <div className="rounded-3xl border border-border bg-card p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                  <div className="relative lg:col-span-4">
                    <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      value={leadQuery}
                      onChange={(e) => setLeadQuery(e.target.value)}
                      placeholder="جستجو با نام، موبایل یا شرکت..."
                      className="h-11 w-full rounded-full border border-input bg-muted/40 ps-10 pe-4 text-xs sm:text-sm focus:outline-none"
                    />
                  </div>

                  <select
                    value={leadStatus}
                    onChange={(e) => setLeadStatus(e.target.value)}
                    aria-label="فیلتر وضعیت"
                    className="h-11 lg:col-span-2 rounded-full border border-input bg-muted/40 px-3.5 text-xs font-bold"
                  >
                    <option value="همه">وضعیت: همه</option>
                    <option value="جدید">جدید</option>
                    <option value="تماس اولیه">تماس اولیه</option>
                    <option value="واجد شرایط">واجد شرایط</option>
                    <option value="رد شده">رد شده</option>
                  </select>

                  <select
                    value={leadPriority}
                    onChange={(e) => setLeadPriority(e.target.value)}
                    aria-label="فیلتر اولویت"
                    className="h-11 lg:col-span-2 rounded-full border border-input bg-muted/40 px-3.5 text-xs font-bold"
                  >
                    <option value="همه">اولویت: همه</option>
                    <option value="فوری">فوری</option>
                    <option value="بالا">بالا</option>
                    <option value="متوسط">متوسط</option>
                    <option value="پایین">پایین</option>
                  </select>

                  <select
                    value={leadSource}
                    onChange={(e) => setLeadSource(e.target.value)}
                    aria-label="فیلتر منبع ورود"
                    className="h-11 lg:col-span-2 rounded-full border border-input bg-muted/40 px-3.5 text-xs font-bold"
                  >
                    <option value="همه">منبع: همه</option>
                    <option value="وب‌سایت">وب‌سایت</option>
                    <option value="نمایشگاه">نمایشگاه</option>
                    <option value="اینستاگرام">اینستاگرام</option>
                    <option value="معرفی">معرفی</option>
                    <option value="تبلیغات">تبلیغات</option>
                  </select>

                  <button
                    onClick={() => setLeadFormOpen(true)}
                    className="min-h-[44px] lg:col-span-2 rounded-full bg-primary text-primary-foreground px-4 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    <span>ثبت سرنخ جدید</span>
                  </button>
                </div>

                {/* Desktop Data Table (md:block) */}
                <div className="hidden md:block rounded-3xl border border-border bg-card p-4 shadow-sm overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-muted-foreground">
                        <th className="py-3 px-3 text-start w-10">
                          <input
                            type="checkbox"
                            checked={
                              leads.length > 0 && selectedLeadIds.length === leads.length
                            }
                            onChange={(e) =>
                              setSelectedLeadIds(
                                e.target.checked ? leads.map((l) => l.id) : []
                              )
                            }
                            aria-label="انتخاب همه سرنخ‌ها"
                            className="h-4 w-4 rounded border-border"
                          />
                        </th>
                        <th className="py-3 px-3 text-start">نام و نام خانوادگی</th>
                        <th className="py-3 px-3 text-start">شماره تماس</th>
                        <th className="py-3 px-3 text-start">شرکت</th>
                        <th className="py-3 px-3 text-start">منبع ورود</th>
                        <th className="py-3 px-3 text-start">اولویت</th>
                        <th className="py-3 px-3 text-start">وضعیت</th>
                        <th className="py-3 px-3 text-start">کارشناس مسئول</th>
                        <th className="py-3 px-3 text-start">تاریخ ثبت</th>
                        <th className="py-3 px-3 text-end">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {leads
                        .filter((l) => {
                          const q =
                            !leadQuery ||
                            l.fullName.includes(leadQuery) ||
                            l.company.includes(leadQuery) ||
                            l.phone.includes(toEnglishDigits(leadQuery));
                          const s = leadStatus === "همه" || l.status === leadStatus;
                          const p = leadPriority === "همه" || l.priority === leadPriority;
                          const src = leadSource === "همه" || l.source === leadSource;
                          return q && s && p && src;
                        })
                        .map((lead) => (
                          <tr key={lead.id} className="hover:bg-muted/30">
                            <td className="py-3.5 px-3">
                              <input
                                type="checkbox"
                                checked={selectedLeadIds.includes(lead.id)}
                                onChange={() =>
                                  setSelectedLeadIds((prev) =>
                                    prev.includes(lead.id)
                                      ? prev.filter((id) => id !== lead.id)
                                      : [...prev, lead.id]
                                  )
                                }
                                className="h-4 w-4 rounded border-border"
                              />
                            </td>
                            <td className="py-3.5 px-3 font-bold text-foreground">
                              {lead.fullName}
                            </td>
                            <td className="py-3.5 px-3">
                              <button
                                onClick={() =>
                                  showToast(
                                    `در حال برقراری تماس ابری VoIP با ${toPersianDigits(
                                      lead.phone
                                    )}...`
                                  )
                                }
                                dir="ltr"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground hover:underline"
                              >
                                <PhoneCall className="h-3.5 w-3.5 text-emerald-600" />
                                {toPersianDigits(lead.phone)}
                              </button>
                            </td>
                            <td className="py-3.5 px-3 text-xs text-muted-foreground">
                              {lead.company}
                            </td>
                            <td className="py-3.5 px-3">
                              <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-bold">
                                {lead.source}
                              </span>
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  lead.priority === "فوری" || lead.priority === "بالا"
                                    ? "bg-rose-500/10 text-rose-600"
                                    : lead.priority === "متوسط"
                                    ? "bg-amber-500/10 text-amber-600"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {lead.priority}
                              </span>
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  lead.status === "واجد شرایط"
                                    ? "bg-emerald-500/10 text-emerald-600"
                                    : lead.status === "رد شده"
                                    ? "bg-rose-500/10 text-rose-600"
                                    : "bg-amber-500/10 text-amber-600"
                                }`}
                              >
                                {lead.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-center gap-2">
                                <div className="h-7 w-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center text-[11px] font-extrabold">
                                  {lead.agentInitials}
                                </div>
                                <span className="text-xs font-semibold">{lead.agent}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-xs text-muted-foreground">
                              {lead.createdAt}
                            </td>
                            <td className="py-3.5 px-3 text-end">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setConvertModalLead(lead);
                                    setConvertDealTitle(`قرارداد ${lead.company}`);
                                  }}
                                  className="min-h-[36px] rounded-full bg-primary text-primary-foreground px-3.5 py-1 text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  تبدیل به مشتری
                                </button>
                                <button
                                  onClick={() => showToast(`گزینه‌های سرنخ «${lead.fullName}»`)}
                                  aria-label="عملیات بیشتر"
                                  className="h-9 w-9 rounded-full hover:bg-muted flex items-center justify-center"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View (md:hidden) */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {leads.map((lead) => (
                    <div
                      key={lead.id}
                      className="rounded-3xl border border-border bg-card p-4 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-extrabold text-sm text-foreground">
                            {lead.fullName}
                          </h3>
                          <p className="text-xs text-muted-foreground">{lead.company}</p>
                        </div>
                        <span className="rounded-full bg-rose-500/10 text-rose-600 px-2.5 py-0.5 text-[11px] font-bold">
                          {lead.priority}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span dir="ltr" className="font-bold">
                          {toPersianDigits(lead.phone)}
                        </span>
                        <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 font-bold">
                          {lead.status}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setConvertModalLead(lead);
                          setConvertDealTitle(`قرارداد ${lead.company}`);
                        }}
                        className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-xs font-bold"
                      >
                        تبدیل به مشتری
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ----------------------------------------------------------------
                SCREEN 5: CUSTOMERS & COMPANIES DIRECTORY + DETAIL PROFILE
            ---------------------------------------------------------------- */}
            {route === "customers" && (
              <>
                {!activeCustomerId ? (
                  <div className="space-y-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                          مخاطبین و شرکت‌ها
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                          بانک جامع اشخاص حقیقی و سازمان‌ها به همراه تاریخچه کامل تعاملات
                        </p>
                      </div>

                      <div className="inline-flex rounded-full bg-card p-1 border border-border self-start">
                        <button
                          onClick={() => setCustomerTab("PERSON")}
                          className={`min-h-[40px] rounded-full px-5 text-xs font-bold transition-all ${
                            customerTab === "PERSON"
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          اشخاص حقیقی
                        </button>
                        <button
                          onClick={() => setCustomerTab("COMPANY")}
                          className={`min-h-[40px] rounded-full px-5 text-xs font-bold transition-all ${
                            customerTab === "COMPANY"
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          شرکت‌ها و سازمان‌ها
                        </button>
                      </div>
                    </div>

                    <div className="rounded-3xl border border-border bg-card p-4 shadow-sm">
                      <div className="relative max-w-md">
                        <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                          value={customerSearch}
                          onChange={(e) => setCustomerSearch(e.target.value)}
                          placeholder="جستجو در نام مشتری، شرکت یا برچسب..."
                          className="h-11 w-full rounded-full border border-input bg-muted/40 ps-10 pe-4 text-xs sm:text-sm focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {customers
                        .filter(
                          (c) =>
                            c.type === customerTab &&
                            (!customerSearch ||
                              c.fullName.includes(customerSearch) ||
                              c.company.includes(customerSearch))
                        )
                        .map((cust) => (
                          <div
                            key={cust.id}
                            onClick={() => setActiveCustomerId(cust.id)}
                            className="cursor-pointer rounded-3xl border border-border bg-card p-5 shadow-sm hover:border-primary transition-all space-y-4"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3.5">
                                <div className="h-12 w-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-base">
                                  {cust.fullName.slice(0, 2)}
                                </div>
                                <div>
                                  <h3 className="font-extrabold text-base text-foreground">
                                    {cust.fullName}
                                  </h3>
                                  <p className="text-xs text-muted-foreground">
                                    {cust.roleTitle} • {cust.company}
                                  </p>
                                </div>
                              </div>
                              <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-3 py-1 text-[11px] font-bold">
                                {cust.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {cust.tags.map((tg) => (
                                <span
                                  key={tg}
                                  className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground"
                                >
                                  #{tg}
                                </span>
                              ))}
                            </div>

                            <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">
                                مسئول: <strong className="text-foreground">{cust.owner}</strong>
                              </span>
                              <span className="font-extrabold text-foreground">
                                مشاهده پرونده ۳۶۰ درجه ←
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ) : (
                  /* Customer Detail / Profile Screen (/customers/[id]) */
                  (() => {
                    const cust =
                      customers.find((c) => c.id === activeCustomerId) || customers[0];
                    const custDeals = deals.filter((d) => d.customerId === cust.id);

                    return (
                      <div className="space-y-5">
                        <button
                          onClick={() => setActiveCustomerId(null)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted"
                        >
                          <ArrowRight className="h-4 w-4" />
                          بازگشت به لیست مخاطبین و شرکت‌ها
                        </button>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                          {/* Left Pane (Desktop 1/3 -> 4 cols) */}
                          <div className="lg:col-span-4 space-y-5">
                            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
                              <div className="flex items-center gap-4">
                                <div className="h-16 w-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-xl font-black">
                                  {cust.fullName.slice(0, 2)}
                                </div>
                                <div>
                                  <h1 className="text-lg font-extrabold text-foreground">
                                    {cust.fullName}
                                  </h1>
                                  <p className="text-xs text-muted-foreground">{cust.roleTitle}</p>
                                  <span className="mt-2 inline-block rounded-full bg-emerald-500/10 text-emerald-600 px-3 py-0.5 text-[11px] font-bold">
                                    {cust.status}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-2.5 pt-4 border-t border-border text-xs">
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">تلفن تماس:</span>
                                  <span dir="ltr" className="font-bold">
                                    {toPersianDigits(cust.phone)}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">ایمیل:</span>
                                  <span dir="ltr" className="font-semibold">
                                    {cust.email}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">شرکت مرتبط:</span>
                                  <span className="font-bold text-foreground underline">
                                    {cust.company}
                                  </span>
                                </div>
                              </div>

                              <div className="rounded-2xl bg-muted/60 px-3.5 py-2.5 border border-border text-xs font-bold flex items-center justify-between">
                                <span className="text-muted-foreground">مسئول پیگیری:</span>
                                <span className="text-foreground">{cust.owner}</span>
                              </div>

                              {/* Tags */}
                              <div className="flex flex-wrap gap-1.5">
                                {cust.tags.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-[11px] font-bold"
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>

                              {/* Quick Action Buttons */}
                              <div className="grid grid-cols-3 gap-2 pt-2">
                                <button
                                  onClick={() =>
                                    showToast(`تماس تلفنی با ${cust.fullName} برقرار شد.`)
                                  }
                                  className="min-h-[42px] rounded-2xl border border-border bg-muted/50 hover:bg-muted text-[11px] font-bold flex flex-col items-center justify-center gap-1 p-2"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                  <span>تماس تلفنی</span>
                                </button>
                                <button
                                  onClick={() => setActivityComposerTab("SMS")}
                                  className="min-h-[42px] rounded-2xl border border-border bg-muted/50 hover:bg-muted text-[11px] font-bold flex flex-col items-center justify-center gap-1 p-2"
                                >
                                  <MessageSquare className="h-3.5 w-3.5" />
                                  <span>ارسال پیامک</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setRoute("pipeline");
                                    setNewDealDialogOpen(true);
                                  }}
                                  className="min-h-[42px] rounded-2xl bg-primary text-primary-foreground text-[11px] font-bold flex flex-col items-center justify-center gap-1 p-2"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>معامله جدید</span>
                                </button>
                              </div>
                            </div>

                            {/* Associated Deals List */}
                            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-3">
                              <h2 className="text-sm font-extrabold text-foreground">
                                معاملات مرتبط ({toPersianDigits(custDeals.length)})
                              </h2>
                              {custDeals.map((d) => (
                                <div
                                  key={d.id}
                                  className="rounded-2xl border border-border bg-muted/40 p-3.5 space-y-1.5"
                                >
                                  <p className="text-xs font-bold text-foreground">{d.title}</p>
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-extrabold text-emerald-600">
                                      {formatMoney(d.amount, "IRT")}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {d.expectedCloseDate}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Right Pane (Desktop 2/3 -> 8 cols) */}
                          <div className="lg:col-span-8 space-y-6">
                            {/* Tabbed Activity Composer Box */}
                            <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-4">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl bg-muted p-1">
                                {(
                                  [
                                    { id: "NOTE", label: "یادداشت", icon: FileText },
                                    { id: "CALL", label: "ثبت تماس", icon: Phone },
                                    { id: "TASK", label: "ایجاد وظیفه", icon: CheckSquare },
                                    { id: "SMS", label: "ارسال پیامک", icon: MessageSquare },
                                  ] as const
                                ).map((tab) => {
                                  const Icon = tab.icon;
                                  return (
                                    <button
                                      key={tab.id}
                                      onClick={() => setActivityComposerTab(tab.id)}
                                      className={`min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                        activityComposerTab === tab.id
                                          ? "bg-card text-foreground shadow-sm"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      <Icon className="h-3.5 w-3.5" />
                                      <span>{tab.label}</span>
                                    </button>
                                  );
                                })}
                              </div>

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const content =
                                    activityComposerTab === "SMS"
                                      ? smsTemplateChoice.replace("{{نام}}", cust.fullName)
                                      : activityText;
                                  if (!content.trim()) return;

                                  const titleMap = {
                                    NOTE: "یادداشت ثبت‌شده توسط کارشناس",
                                    CALL: `تماس تلفنی • نتیجه: ${callOutcome}`,
                                    TASK: `وظیفه پیگیری • سررسید ${taskDueDate}`,
                                    SMS: "ارسال پیامک مستقیم به مشتری",
                                  };

                                  const newAct: TimelineActivity = {
                                    id: `ACT-${Date.now()}`,
                                    customerId: cust.id,
                                    type: activityComposerTab === "TASK" ? "NOTE" : activityComposerTab,
                                    title: titleMap[activityComposerTab],
                                    detail: content,
                                    meta:
                                      activityComposerTab === "CALL"
                                        ? `مدت تماس: ${toPersianDigits(callDuration)} دقیقه`
                                        : activityComposerTab === "TASK" && taskSmsAlert
                                        ? "همراه با یادآور پیامکی"
                                        : undefined,
                                    agent: "آرش کاظمی",
                                    shamsiDateTime: "۱۴۰۳/۰۸/۲۵ • هم‌اکنون",
                                  };
                                  setActivities((prev) => [newAct, ...prev]);
                                  setActivityText("");
                                  showToast("فعالیت جدید با موفقیت در تایم‌لاین ثبت شد.");
                                }}
                                className="space-y-3"
                              >
                                {activityComposerTab === "CALL" && (
                                  <div className="grid grid-cols-2 gap-3">
                                    <select
                                      value={callOutcome}
                                      onChange={(e) => setCallOutcome(e.target.value)}
                                      className="h-10 rounded-xl border border-input bg-muted/40 px-3 text-xs font-bold"
                                    >
                                      <option value="موفق">نتیجه: تماس موفق</option>
                                      <option value="بی‌پاسخ">نتیجه: بی‌پاسخ</option>
                                      <option value="پیگیری بعدی">نتیجه: نیاز به پیگیری بعدی</option>
                                    </select>
                                    <input
                                      value={callDuration}
                                      onChange={(e) => setCallDuration(e.target.value)}
                                      placeholder="مدت تماس (دقیقه)"
                                      className="h-10 rounded-xl border border-input bg-muted/40 px-3 text-xs font-bold"
                                    />
                                  </div>
                                )}

                                {activityComposerTab === "TASK" && (
                                  <div className="flex flex-wrap items-center gap-3">
                                    <input
                                      value={taskDueDate}
                                      onChange={(e) => setTaskDueDate(e.target.value)}
                                      placeholder="تاریخ شمسی (مثلاً ۱۴۰۳/۰۸/۲۸)"
                                      className="h-10 rounded-xl border border-input bg-muted/40 px-3 text-xs font-bold"
                                    />
                                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={taskSmsAlert}
                                        onChange={(e) => setTaskSmsAlert(e.target.checked)}
                                      />
                                      <span>یادآور پیامکی فعال شود</span>
                                    </label>
                                  </div>
                                )}

                                {activityComposerTab === "SMS" ? (
                                  <div className="space-y-2">
                                    <select
                                      value={smsTemplateChoice}
                                      onChange={(e) => setSmsTemplateChoice(e.target.value)}
                                      className="h-10 w-full rounded-xl border border-input bg-muted/40 px-3 text-xs font-bold"
                                    >
                                      <option value="سلام {{نام}} عزیز، پیرو مذاکره انجام‌شده، جزئیات پیشنهاد ویژه پیوند CRM خدمت شما ارسال شد.">
                                        قالب ۱: ارسال پیشنهاد ویژه پس از مذاکره
                                      </option>
                                      <option value="سلام {{نام}} عزیز، پیش‌فاکتور شما صادر گردید. جهت تایید نهایی با شما در ارتباط هستیم.">
                                        قالب ۲: اطلاع‌رسانی صدور پیش‌فاکتور
                                      </option>
                                    </select>
                                    <div className="rounded-2xl bg-muted/50 p-3 text-xs text-muted-foreground border border-border">
                                      <strong className="text-foreground">پیش‌نمایش پیامک: </strong>
                                      {smsTemplateChoice.replace("{{نام}}", cust.fullName)}
                                    </div>
                                  </div>
                                ) : (
                                  <textarea
                                    value={activityText}
                                    onChange={(e) => setActivityText(e.target.value)}
                                    placeholder="شرح جلسه، نکته کلیدی یا جزئیات تماس را بنویسید..."
                                    className="w-full min-h-[96px] rounded-2xl border border-input bg-muted/40 p-3.5 text-xs sm:text-sm focus:outline-none"
                                  />
                                )}

                                <div className="flex justify-end">
                                  <button
                                    type="submit"
                                    className="min-h-[42px] rounded-full bg-primary text-primary-foreground px-6 text-xs font-bold"
                                  >
                                    ثبت در تایم‌لاین
                                  </button>
                                </div>
                              </form>
                            </div>

                            {/* Chronological Vertical Timeline Stream */}
                            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
                              <h2 className="text-base font-extrabold text-foreground">
                                تایم‌لاین تعاملات و رویدادها
                              </h2>

                              <div className="relative border-s-2 border-border ms-4 ps-6 space-y-5">
                                {activities.map((act) => {
                                  const iconTone =
                                    act.type === "NOTE"
                                      ? "bg-amber-500/10 text-amber-600"
                                      : act.type === "CALL"
                                      ? "bg-sky-500/10 text-sky-600"
                                      : act.type === "SMS"
                                      ? "bg-emerald-500/10 text-emerald-600"
                                      : "bg-violet-500/10 text-violet-600";

                                  const TypeIcon =
                                    act.type === "NOTE"
                                      ? FileText
                                      : act.type === "CALL"
                                      ? Phone
                                      : act.type === "SMS"
                                      ? MessageSquare
                                      : Layers;

                                  return (
                                    <div
                                      key={act.id}
                                      className="relative rounded-2xl border border-border bg-muted/30 p-4 space-y-2"
                                    >
                                      <div
                                        className={`absolute -start-[41px] top-4 h-8 w-8 rounded-full flex items-center justify-center ring-4 ring-card ${iconTone}`}
                                      >
                                        <TypeIcon className="h-4 w-4" />
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="text-xs sm:text-sm font-extrabold text-foreground">
                                          {act.title}
                                        </h3>
                                        <span className="text-[11px] font-semibold text-muted-foreground">
                                          {act.shamsiDateTime}
                                        </span>
                                      </div>

                                      <p className="text-xs text-muted-foreground leading-relaxed">
                                        {act.detail}
                                      </p>

                                      <div className="flex items-center justify-between text-[11px] pt-1">
                                        <span className="font-bold text-foreground">
                                          کارشناس: {act.agent}
                                        </span>
                                        {act.meta && (
                                          <span className="rounded-full bg-card border border-border px-2.5 py-0.5 font-semibold">
                                            {act.meta}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                )}
              </>
            )}

            {/* ----------------------------------------------------------------
                SCREEN 6: VISUAL SALES PIPELINE (KANBAN BOARD) (/pipeline)
            ---------------------------------------------------------------- */}
            {route === "pipeline" && (
              <div className="space-y-6">
                {/* Top Board Header */}
                <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={selectedPipeline}
                      onChange={(e) =>
                        setSelectedPipeline(e.target.value as typeof selectedPipeline)
                      }
                      aria-label="انتخاب کاریز فروش"
                      className="h-11 rounded-full border border-input bg-muted/50 px-4 text-xs sm:text-sm font-extrabold text-foreground"
                    >
                      <option value="sales">کاریز فروش اصلی</option>
                      <option value="marketing">کاریز بازاریابی</option>
                      <option value="export">کاریز صادرات</option>
                    </select>

                    {/* Currency Switcher */}
                    <div className="inline-flex rounded-full bg-muted p-1 border border-border">
                      <button
                        onClick={() => setCurrency("IRT")}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                          currency === "IRT"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        تومان
                      </button>
                      <button
                        onClick={() => setCurrency("USD")}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                          currency === "USD"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        دلار
                      </button>
                    </div>

                    {role !== "کارشناس فروش" && (
                      <select
                        value={pipelineAgentFilter}
                        onChange={(e) => setPipelineAgentFilter(e.target.value)}
                        aria-label="فیلتر کارشناس"
                        className="h-11 rounded-full border border-input bg-muted/50 px-4 text-xs font-bold"
                      >
                        <option value="همه">همه کارشناسان</option>
                        <option value="سارا احمدی">سارا احمدی</option>
                        <option value="آرش کاظمی">آرش کاظمی</option>
                        <option value="مهدی نوری">مهدی نوری</option>
                      </select>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-full bg-accent text-accent-foreground px-4 py-2 text-xs sm:text-sm font-black">
                      مجموع کل کاریز:{" "}
                      {formatMoney(
                        deals
                          .filter(
                            (d) =>
                              d.pipelineId === selectedPipeline &&
                              (pipelineAgentFilter === "همه" ||
                                d.agentName === pipelineAgentFilter)
                          )
                          .reduce((acc, d) => acc + d.amount, 0),
                        currency
                      )}
                    </div>

                    <button
                      onClick={() => {
                        setNewDealStageDefault("initial");
                        setNewDealDialogOpen(true);
                      }}
                      className="min-h-[44px] rounded-full bg-primary text-primary-foreground px-5 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="h-4 w-4" />
                      <span>معامله جدید</span>
                    </button>
                  </div>
                </div>

                {/* Kanban Horizontal Columns (Drag & Drop Enabled) */}
                <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
                  {(
                    [
                      { id: "initial", label: "تماس اولیه" },
                      { id: "present", label: "جلسه پرزنت" },
                      { id: "proforma", label: "صدور پیش‌فاکتور" },
                      { id: "negotiation", label: "مذاکره نهایی" },
                    ] as const
                  ).map((col) => {
                    const colDeals = deals.filter(
                      (d) =>
                        d.pipelineId === selectedPipeline &&
                        d.stageId === col.id &&
                        (pipelineAgentFilter === "همه" || d.agentName === pipelineAgentFilter)
                    );
                    const colTotal = colDeals.reduce((sum, d) => sum + d.amount, 0);

                    return (
                      <div
                        key={col.id}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (!draggedDealId) return;
                          setDeals((prev) =>
                            prev.map((d) =>
                              d.id === draggedDealId
                                ? { ...d, stageId: col.id, rottenDays: 0 }
                                : d
                            )
                          );
                          setDraggedDealId(null);
                          showToast(`معامله به ستون «${col.label}» منتقل شد.`);
                        }}
                        className="w-80 sm:w-88 shrink-0 snap-start rounded-3xl border border-border bg-card p-4 space-y-4 flex flex-col"
                      >
                        {/* Column Header */}
                        <div className="flex items-start justify-between gap-2 px-1">
                          <div className="space-y-1">
                            <h2 className="font-extrabold text-sm text-foreground">
                              {col.label}
                            </h2>
                            <p className="text-[11px] font-bold text-muted-foreground">
                              {toPersianDigits(colDeals.length)} معامله •{" "}
                              {formatMoney(colTotal, currency)}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setNewDealStageDefault(col.id);
                              setNewDealDialogOpen(true);
                            }}
                            aria-label={`افزودن معامله به ${col.label}`}
                            className="h-8 w-8 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition-colors"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Deal Cards */}
                        <div className="space-y-3 flex-1">
                          {colDeals.map((deal) => {
                            const isRotten = deal.rottenDays > deal.maxAllowedDays;
                            return (
                              <div
                                key={deal.id}
                                draggable
                                onDragStart={() => setDraggedDealId(deal.id)}
                                onClick={() => setDetailSheetDeal(deal)}
                                className="cursor-pointer rounded-2xl border border-border bg-muted/40 p-4 space-y-3 hover:border-primary transition-all shadow-sm"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-bold text-xs sm:text-sm text-foreground leading-snug">
                                    {deal.title}
                                  </h3>
                                  {isRotten && (
                                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-rose-500/10 text-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold">
                                      <AlertTriangle className="h-3 w-3" />
                                      {toPersianDigits(deal.rottenDays)} روز راکد
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveCustomerId(deal.customerId);
                                    setRoute("customers");
                                  }}
                                  className="text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline text-start block"
                                >
                                  {deal.customerName} • {deal.companyName}
                                </button>

                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-black text-foreground">
                                    {formatMoney(deal.amount, currency)}
                                  </span>
                                  <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
                                    <CalendarIcon className="h-3 w-3" />
                                    {deal.expectedCloseDate}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-border">
                                  <div className="flex items-center gap-2">
                                    <div className="h-7 w-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center text-[10px] font-extrabold">
                                      {deal.agentInitials}
                                    </div>
                                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                                      <Phone className="h-3 w-3" />
                                      {deal.nextActivity}
                                    </span>
                                  </div>
                                </div>

                                {/* Win / Loss Quick Buttons */}
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="grid grid-cols-2 gap-2 pt-1"
                                >
                                  <button
                                    onClick={() => setWonModalDeal(deal)}
                                    className="min-h-[34px] rounded-full bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 text-xs font-extrabold flex items-center justify-center gap-1"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    موفق (Won)
                                  </button>
                                  <button
                                    onClick={() => setLostModalDeal(deal)}
                                    className="min-h-[34px] rounded-full bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 text-xs font-extrabold flex items-center justify-center gap-1"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    باخت (Lost)
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ----------------------------------------------------------------
                SCREEN 7: TASKS, CALENDAR & ACTIVITIES (/calendar)
            ---------------------------------------------------------------- */}
            {route === "calendar" && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                      تقویم شمسی و مدیریت فعالیت‌ها
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      آبان ۱۴۰۳ • برنامه‌ریزی تماس‌ها، جلسات پرزنت و یادآورهای پیامکی
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex rounded-full bg-card p-1 border border-border">
                      {(
                        [
                          { id: "MONTH", label: "تقویم ماهانه" },
                          { id: "WEEK", label: "نمای هفتگی" },
                          { id: "LIST", label: "لیست وظایف" },
                        ] as const
                      ).map((v) => (
                        <button
                          key={v.id}
                          onClick={() => setCalendarView(v.id)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                            calendarView === v.id
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => setNewTaskDialogOpen(true)}
                      className="min-h-[44px] rounded-full bg-primary text-primary-foreground px-5 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="h-4 w-4" />
                      <span>وظیفه جدید</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Sidebar Filter by Activity Type */}
                  <div className="lg:col-span-3 rounded-3xl border border-border bg-card p-5 shadow-sm space-y-4 self-start">
                    <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                      <Filter className="h-4 w-4" />
                      فیلتر نوع فعالیت‌ها
                    </h2>
                    <div className="space-y-2.5">
                      {(
                        [
                          {
                            key: "CALL",
                            label: "تماس‌ها",
                            dot: "bg-emerald-600",
                          },
                          {
                            key: "MEETING",
                            label: "جلسات",
                            dot: "bg-sky-600",
                          },
                          {
                            key: "FOLLOWUP",
                            label: "پیگیری‌ها",
                            dot: "bg-amber-600",
                          },
                          {
                            key: "NOTE",
                            label: "یادداشت‌ها",
                            dot: "bg-muted-foreground",
                          },
                        ] as const
                      ).map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center justify-between rounded-2xl bg-muted/40 px-3.5 py-2.5 text-xs font-bold cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                            <span>{item.label}</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={enabledActivityTypes[item.key]}
                            onChange={(e) =>
                              setEnabledActivityTypes((prev) => ({
                                ...prev,
                                [item.key]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Shamsi Calendar Grid + Task Cards */}
                  <div className="lg:col-span-9 space-y-6">
                    {calendarView !== "LIST" && (
                      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-extrabold text-base text-foreground">
                            آبان ۱۴۰۳ (امروز: ۲۵ آبان)
                          </h3>
                          <span className="text-xs text-muted-foreground">
                            روی هر روز کلیک کنید تا وظایف همان روز فیلتر شوند
                          </span>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-muted-foreground">
                          {["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"].map(
                            (wd) => (
                              <div key={wd} className="py-2">
                                {wd}
                              </div>
                            )
                          )}
                        </div>

                        <div className="grid grid-cols-7 gap-1.5">
                          {Array.from({ length: calendarView === "WEEK" ? 7 : 30 }, (_, i) => {
                            const dayNum = calendarView === "WEEK" ? 22 + i : i + 1;
                            const isToday = dayNum === 25;
                            const isSelected = dayNum === selectedShamsiDay;
                            const dayTasksCount = tasks.filter(
                              (t) => t.dayOfMonth === dayNum
                            ).length;

                            return (
                              <button
                                key={dayNum}
                                onClick={() => setSelectedShamsiDay(dayNum)}
                                className={`min-h-[58px] rounded-2xl border p-2 flex flex-col items-center justify-between transition-all ${
                                  isSelected
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : isToday
                                    ? "bg-accent text-accent-foreground border-primary"
                                    : "bg-muted/30 border-border hover:bg-muted"
                                }`}
                              >
                                <span className="text-xs font-extrabold">
                                  {toPersianDigits(dayNum)}
                                </span>
                                {dayTasksCount > 0 && (
                                  <span
                                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                                      isSelected
                                        ? "bg-accent text-accent-foreground"
                                        : "bg-emerald-500/10 text-emerald-600"
                                    }`}
                                  >
                                    {toPersianDigits(dayTasksCount)} کار
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Task Item Cards */}
                    <div className="space-y-3">
                      <h3 className="text-sm font-extrabold text-foreground">
                        لیست وظایف{" "}
                        {calendarView !== "LIST"
                          ? `(${toPersianDigits(selectedShamsiDay)} آبان ۱۴۰۳)`
                          : "(همه وظایف فعال)"}
                      </h3>
                      {tasks
                        .filter(
                          (t) =>
                            enabledActivityTypes[t.type] &&
                            (calendarView === "LIST" || t.dayOfMonth === selectedShamsiDay)
                        )
                        .map((tsk) => {
                          const badgeMap = {
                            CALL: {
                              label: "تماس",
                              cls: "bg-emerald-500/10 text-emerald-600",
                            },
                            MEETING: {
                              label: "جلسه",
                              cls: "bg-sky-500/10 text-sky-600",
                            },
                            FOLLOWUP: {
                              label: "پیگیری",
                              cls: "bg-amber-500/10 text-amber-600",
                            },
                            NOTE: {
                              label: "یادداشت",
                              cls: "bg-muted text-muted-foreground",
                            },
                          }[tsk.type];

                          return (
                            <div
                              key={tsk.id}
                              className="rounded-2xl border border-border bg-card p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-3">
                                <input
                                  type="checkbox"
                                  checked={tsk.completed}
                                  onChange={() =>
                                    setTasks((prev) =>
                                      prev.map((item) =>
                                        item.id === tsk.id
                                          ? { ...item, completed: !item.completed }
                                          : item
                                      )
                                    )
                                  }
                                  className="mt-1 h-4 w-4"
                                />
                                <div className="space-y-1">
                                  <p
                                    className={`text-xs sm:text-sm font-bold ${
                                      tsk.completed
                                        ? "line-through text-muted-foreground"
                                        : "text-foreground"
                                    }`}
                                  >
                                    {tsk.title}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    مشتری مرتبط: <span className="underline">{tsk.relatedEntity}</span> • مسئول: {tsk.assignee}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeMap.cls}`}
                                >
                                  {badgeMap.label}
                                </span>
                                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold">
                                  ساعت {toPersianDigits(tsk.dueTime)}
                                </span>
                                {tsk.smsReminder && (
                                  <span className="rounded-full bg-amber-500/10 text-amber-600 px-2.5 py-0.5 text-[11px] font-bold">
                                    یادآور پیامکی
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ----------------------------------------------------------------
                SCREEN 8: SMS & EMAIL MARKETING CAMPAIGNS (/campaigns)
            ---------------------------------------------------------------- */}
            {route === "campaigns" && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                      کمپین‌های پیامک و ایمیل مارکتینگ
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      ارسال هدفمند پیامک انبوه و ایمیل با متغیرهای پویا و صف پردازش زنده
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCampaignMode("LIST")}
                      className={`min-h-[42px] rounded-full px-4 text-xs font-bold border ${
                        campaignMode === "LIST"
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-foreground border-border"
                      }`}
                    >
                      لیست کمپین‌ها
                    </button>
                    <button
                      onClick={() => {
                        setCampaignMode("WIZARD");
                        setWizardStep(1);
                      }}
                      className={`min-h-[42px] rounded-full px-5 text-xs font-bold inline-flex items-center gap-1.5 ${
                        campaignMode === "WIZARD"
                          ? "bg-accent text-accent-foreground"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                      <span>ساخت کمپین جدید</span>
                    </button>
                  </div>
                </div>

                {campaignMode === "LIST" ? (
                  <div className="rounded-3xl border border-border bg-card p-4 sm:p-6 shadow-sm overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th className="py-3 px-4 text-start">نام کمپین</th>
                          <th className="py-3 px-4 text-start">کانال</th>
                          <th className="py-3 px-4 text-start">مخاطبان هدف</th>
                          <th className="py-3 px-4 text-start">وضعیت</th>
                          <th className="py-3 px-4 text-start min-w-[180px]">درصد پیشرفت</th>
                          <th className="py-3 px-4 text-end">تاریخ ارسال</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {campaigns.map((c) => (
                          <tr key={c.id} className="hover:bg-muted/30">
                            <td className="py-4 px-4">
                              <p className="font-bold text-foreground">{c.name}</p>
                              <p className="text-[11px] text-muted-foreground">
                                سرویس‌دهنده: {c.provider}
                              </p>
                            </td>
                            <td className="py-4 px-4">
                              <span className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-bold">
                                {c.channel}
                              </span>
                            </td>
                            <td className="py-4 px-4 font-extrabold">
                              {toPersianDigits(c.audienceCount)} نفر
                            </td>
                            <td className="py-4 px-4">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                  c.status === "پایان یافته"
                                    ? "bg-emerald-500/10 text-emerald-600"
                                    : c.status === "در حال ارسال"
                                    ? "bg-amber-500/10 text-amber-600"
                                    : "bg-muted text-foreground"
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <div className="h-2.5 flex-1 rounded-full bg-muted overflow-hidden">
                                  <div
                                    style={{ width: `${c.progress}%` }}
                                    className="h-full rounded-full bg-primary"
                                  />
                                </div>
                                <span className="text-xs font-extrabold">
                                  {toPersianDigits(c.progress)}٪
                                </span>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-end text-xs text-muted-foreground">
                              {c.sentAt}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* 4-Step Campaign Builder Wizard (/campaigns/new) */
                  <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-6">
                    {/* Stepper Header */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { step: 1, label: "۱. کانال و عنوان" },
                        { step: 2, label: "۲. فیلتر جامعه هدف" },
                        { step: 3, label: "۳. متن پیام و متغیرها" },
                        { step: 4, label: "۴. تایید و ارسال به صف" },
                      ].map((s) => (
                        <button
                          key={s.step}
                          onClick={() => setWizardStep(s.step as typeof wizardStep)}
                          className={`min-h-[42px] rounded-2xl px-3 text-xs font-extrabold border transition-all ${
                            wizardStep === s.step
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted/40 text-muted-foreground border-border"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>

                    {wizardStep === 1 && (
                      <div className="space-y-4 max-w-xl">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold">عنوان کمپین</label>
                          <input
                            value={cmpName}
                            onChange={(e) => setCmpName(e.target.value)}
                            className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-4 text-xs sm:text-sm font-bold"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setCmpChannel("پیامک");
                              setCmpProvider("کاوه‌نگار");
                            }}
                            className={`min-h-[48px] rounded-2xl border text-xs font-bold ${
                              cmpChannel === "پیامک"
                                ? "bg-accent text-accent-foreground border-primary"
                                : "bg-muted/30 border-border"
                            }`}
                          >
                            پنل پیامکی (کاوه‌نگار / SMS.ir)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCmpChannel("ایمیل");
                              setCmpProvider("سرویس ایمیل سازمانی");
                            }}
                            className={`min-h-[48px] rounded-2xl border text-xs font-bold ${
                              cmpChannel === "ایمیل"
                                ? "bg-accent text-accent-foreground border-primary"
                                : "bg-muted/30 border-border"
                            }`}
                          >
                            ایمیل مارکتینگ (SMTP)
                          </button>
                        </div>

                        {cmpChannel === "پیامک" && (
                          <select
                            value={cmpProvider}
                            onChange={(e) => setCmpProvider(e.target.value)}
                            className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-4 text-xs font-bold"
                          >
                            <option value="کاوه‌نگار">درگاه پیامک کاوه‌نگار (خط اختصاصی)</option>
                            <option value="SMS.ir">درگاه پیامک SMS.ir</option>
                          </select>
                        )}
                      </div>
                    )}

                    {wizardStep === 2 && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <select
                            value={cmpTargetType}
                            onChange={(e) => setCmpTargetType(e.target.value)}
                            className="h-11 rounded-2xl border border-input bg-muted/40 px-3.5 text-xs font-bold"
                          >
                            <option value="سرنخ‌ها و مشتریان">نوع: سرنخ‌ها و مشتریان</option>
                            <option value="فقط سرنخ‌ها">نوع: فقط سرنخ‌ها</option>
                          </select>
                          <select
                            value={cmpSourceFilter}
                            onChange={(e) => setCmpSourceFilter(e.target.value)}
                            className="h-11 rounded-2xl border border-input bg-muted/40 px-3.5 text-xs font-bold"
                          >
                            <option value="همه منابع">منبع ورودی: همه</option>
                            <option value="نمایشگاه">منبع: نمایشگاه الکامپ</option>
                            <option value="وب‌سایت">منبع: وب‌سایت</option>
                          </select>
                          <select
                            value={cmpStatusFilter}
                            onChange={(e) => setCmpStatusFilter(e.target.value)}
                            className="h-11 rounded-2xl border border-input bg-muted/40 px-3.5 text-xs font-bold"
                          >
                            <option value="واجد شرایط">وضعیت: واجد شرایط</option>
                            <option value="جدید">وضعیت: جدید</option>
                          </select>
                          <select
                            value={cmpAgentFilter}
                            onChange={(e) => setCmpAgentFilter(e.target.value)}
                            className="h-11 rounded-2xl border border-input bg-muted/40 px-3.5 text-xs font-bold"
                          >
                            <option value="همه کارشناسان">کارشناس: همه</option>
                            <option value="سارا احمدی">کارشناس: سارا احمدی</option>
                            <option value="آرش کاظمی">کارشناس: آرش کاظمی</option>
                          </select>
                        </div>

                        {/* Live Recipient Counter Box */}
                        <div className="lg:col-span-5 rounded-3xl border border-border bg-muted/60 p-6 text-center space-y-2">
                          <span className="text-xs font-bold text-muted-foreground">
                            شمارنده زنده گیرندگان واجد شرایط
                          </span>
                          <p className="text-2xl sm:text-3xl font-black text-foreground">
                            {toPersianDigits(computedAudienceCount)} مخاطب منطبق بر این فیلتر
                          </p>
                          <span className="inline-block rounded-full bg-emerald-500/10 text-emerald-600 px-3 py-0.5 text-xs font-bold">
                            شماره‌های معتبر و بدون لیست سیاه
                          </span>
                        </div>
                      </div>
                    )}

                    {wizardStep === 3 && (
                      <div className="space-y-4 max-w-2xl">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold">درج متغیر داینامیک:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {["{{نام}}", "{{شرکت}}", "{{نام_کارشناس}}"].map((tok) => (
                              <button
                                key={tok}
                                type="button"
                                onClick={() => setCmpBody((prev) => `${prev} ${tok}`)}
                                className="rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-xs font-bold"
                              >
                                + {tok}
                              </button>
                            ))}
                          </div>
                        </div>

                        <textarea
                          value={cmpBody}
                          onChange={(e) => setCmpBody(e.target.value)}
                          className="w-full min-h-[130px] rounded-2xl border border-input bg-muted/40 p-4 text-xs sm:text-sm leading-relaxed"
                        />

                        <div className="flex items-center justify-between rounded-2xl bg-muted/60 px-4 py-2.5 text-xs font-bold">
                          <span>
                            تعداد کاراکتر فارسی: {toPersianDigits(cmpBody.length)} کاراکتر
                          </span>
                          <span>
                            معادل {toPersianDigits(smsPagesCount)} صفحه پیامک استاندارد
                          </span>
                        </div>
                      </div>
                    )}

                    {wizardStep === 4 && (
                      <div className="space-y-4 max-w-xl">
                        <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
                          <p>
                            <strong>عنوان کمپین:</strong> {cmpName}
                          </p>
                          <p>
                            <strong>کانال و درگاه:</strong> {cmpChannel} ({cmpProvider})
                          </p>
                          <p>
                            <strong>تعداد گیرندگان:</strong>{" "}
                            {toPersianDigits(computedAudienceCount)} مخاطب
                          </p>
                          <p className="pt-2 border-t border-border text-muted-foreground">
                            {cmpBody}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={cmpSubmitting}
                          onClick={() => {
                            setCmpSubmitting(true);
                            setTimeout(() => {
                              setCampaigns((prev) => [
                                {
                                  id: `CMP-${Date.now()}`,
                                  name: cmpName,
                                  channel: cmpChannel,
                                  provider: cmpProvider,
                                  audienceCount: computedAudienceCount,
                                  status: "در صف",
                                  progress: 12,
                                  sentAt: "۱۴۰۳/۰۸/۲۵ • هم‌اکنون",
                                },
                                ...prev,
                              ]);
                              setCmpSubmitting(false);
                              setCampaignMode("LIST");
                              showToast(
                                "کمپین با موفقیت در صف ارسال ورکر بک‌گراند ثبت شد."
                              );
                            }, 700);
                          }}
                          className="min-h-[48px] rounded-full bg-primary text-primary-foreground px-8 text-sm font-bold inline-flex items-center gap-2"
                        >
                          <Send className="h-4 w-4" />
                          <span>
                            {cmpSubmitting
                              ? "در حال ثبت در صف ارسال..."
                              : "ارسال کمپین"}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Wizard Footer Controls */}
                    <div className="pt-4 border-t border-border flex items-center justify-between">
                      <button
                        type="button"
                        disabled={wizardStep === 1}
                        onClick={() =>
                          setWizardStep((s) => Math.max(1, s - 1) as typeof wizardStep)
                        }
                        className="min-h-[40px] rounded-full border border-border px-5 text-xs font-bold disabled:opacity-40"
                      >
                        مرحله قبلی
                      </button>
                      {wizardStep < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            setWizardStep((s) => Math.min(4, s + 1) as typeof wizardStep)
                          }
                          className="min-h-[40px] rounded-full bg-primary text-primary-foreground px-6 text-xs font-bold"
                        >
                          مرحله بعدی
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ----------------------------------------------------------------
                SETTINGS & PERMISSIONS (/settings)
            ---------------------------------------------------------------- */}
            {route === "settings" && (
              <div className="max-w-3xl rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-muted flex items-center justify-center">
                    <SlidersHorizontal className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-xl font-extrabold text-foreground">
                      تنظیمات سامانه و سطوح دسترسی
                    </h1>
                    <p className="text-xs text-muted-foreground">
                      پیکربندی درگاه‌های پیامکی، قوانین رکود معاملات و نقش‌های کاربری
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-1.5">
                    <p className="font-extrabold text-foreground">قانون هشدار معاملات راکد</p>
                    <p className="text-muted-foreground">
                      توقف بیش از {toPersianDigits(5)} روز در هر مرحله کاریز به صورت خودکار هشدار قرمز ایجاد می‌کند.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-1.5">
                    <p className="font-extrabold text-foreground">تخصیص هوشمند سرنخ‌ها (Round-Robin)</p>
                    <p className="text-muted-foreground">
                      توزیع متوازن سرنخ‌های جدید بین کارشناسان آنلاین بوت‌کمپ فروش فعال است.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* ====================================================================
            SCREEN 9: GENERATIVE UI AI ASSISTANT (FLOATING BUTTON + DRAWER)
        ==================================================================== */}
        <button
          onClick={() => setAiOpen(true)}
          aria-label="دستیار هوشمند پیوند (Ctrl + J)"
          className="fixed bottom-6 end-6 z-40 h-14 px-5 rounded-full bg-primary text-primary-foreground shadow-xl flex items-center gap-2.5 hover:scale-105 transition-transform"
        >
          <Sparkles className="h-5 w-5 text-emerald-400" />
          <span className="text-xs sm:text-sm font-extrabold">دستیار هوش مصنوعی</span>
          <kbd className="hidden sm:inline-block rounded-full bg-card/20 px-2 py-0.5 text-[10px]">
            Ctrl+J
          </kbd>
        </button>

        {aiOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-background/80 backdrop-blur-sm"
              onClick={() => setAiOpen(false)}
            />
            <div className="relative z-10 w-full max-w-md bg-card h-full border-s border-border shadow-2xl flex flex-col">
              {/* Drawer Header */}
              <div className="p-5 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-2xl bg-accent text-accent-foreground flex items-center justify-center">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-foreground">
                      دستیار هوشمند پیوند CRM
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      Generative UI • تحلیل زنده و اجرای دستورات
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setAiOpen(false)}
                  aria-label="بستن دستیار هوشمند"
                  className="h-9 w-9 rounded-full bg-muted flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Chat Thread with Embedded Generative UI Widgets */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {aiMessages.map((m) => (
                  <div key={m.id} className="space-y-2.5">
                    <div
                      className={`flex ${
                        m.role === "user" ? "justify-start" : "justify-end"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                          m.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-foreground"
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>

                    {/* Widget 1: Lead Quick Card Widget */}
                    {m.widget === "LEAD_CARD" && (
                      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center text-xs font-extrabold">
                              ار
                            </div>
                            <div>
                              <p className="text-xs font-extrabold text-foreground">
                                امیرحسین رضایی
                              </p>
                              <p dir="ltr" className="text-[11px] text-muted-foreground text-start">
                                ۰۹۱۲ ۳۴۵ ۶۷۸۹
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full bg-rose-500/10 text-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold">
                            اولویت فوری
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => {
                              setAiOpen(false);
                              showToast("در حال تماس با امیرحسین رضایی (۰۹۱۲۳۴۵۶۷۸۹)...");
                            }}
                            className="min-h-[38px] rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <PhoneCall className="h-3.5 w-3.5" />
                            تماس بگیرید
                          </button>
                          <button
                            onClick={() => {
                              setAiOpen(false);
                              setConvertModalLead(leads[0]);
                              setConvertDealTitle(`قرارداد ${leads[0].company}`);
                            }}
                            className="min-h-[38px] rounded-full border border-border bg-muted/50 text-xs font-bold"
                          >
                            تبدیل
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Widget 2: Metric Visualizer Widget */}
                    {m.widget === "PIPELINE_METRIC" && (
                      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-muted-foreground">
                            مجموع ارزش پایپ‌لاین هفته
                          </span>
                          <span className="font-black text-foreground">
                            {formatMoney(3720000000, "IRT")}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {[
                            { name: "تماس اولیه", pct: 25 },
                            { name: "جلسه پرزنت", pct: 45 },
                            { name: "صدور پیش‌فاکتور", pct: 68 },
                            { name: "مذاکره نهایی", pct: 88 },
                          ].map((st) => (
                            <div key={st.name} className="space-y-1">
                              <div className="flex justify-between text-[10px] font-bold">
                                <span>{st.name}</span>
                                <span>{toPersianDigits(st.pct)}٪</span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  style={{ width: `${st.pct}%` }}
                                  className="h-full rounded-full bg-primary"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Widget 3: Human-in-the-Loop Approval Action Widget */}
                    {m.widget === "APPROVAL_ACTION" && (
                      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
                        <div className="flex items-start gap-2">
                          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          <div className="space-y-1 text-xs">
                            <p className="font-extrabold text-foreground">
                              ارسال پیامک به {toPersianDigits(50)} مشتری راکد
                            </p>
                            <p className="rounded-xl bg-muted/60 p-2.5 text-[11px] text-muted-foreground border border-border">
                              «سلام {"{{نام}}"} عزیز، کد تخفیف ۲۰٪ تمدید اشتراک پیوند CRM تا پایان هفته برای شما فعال شد.»
                            </p>
                          </div>
                        </div>

                        {!aiApprovalDone ? (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={() => {
                                setAiApprovalDone(true);
                                showToast("۵۰ پیامک تخفیف با موفقیت در صف ارسال ثبت شد.");
                              }}
                              className="min-h-[38px] rounded-full bg-primary text-primary-foreground text-xs font-bold"
                            >
                              تایید و ارسال به صف
                            </button>
                            <button
                              onClick={() =>
                                showToast("عملیات ارسال پیامک گروهی لغو شد.")
                              }
                              className="min-h-[38px] rounded-full hover:bg-muted text-xs font-bold text-muted-foreground"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <div className="rounded-xl bg-emerald-500/10 text-emerald-600 px-3 py-2 text-xs font-bold text-center">
                            ✓ تایید شد و در صف ارسال پیامک قرار گرفت
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Suggestion Chips + Prompt Input */}
              <div className="p-4 border-t border-border space-y-2.5">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {[
                    "این سرنخ‌ها نیاز به پیگیری فوری دارند",
                    "وضعیت پایپ‌لاین این هفته چطوره؟",
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setAiPrompt(chip)}
                      className="shrink-0 rounded-full border border-border bg-muted/50 px-3 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!aiPrompt.trim()) return;
                    const q = aiPrompt;
                    setAiMessages((prev) => [
                      ...prev,
                      { id: `u-${Date.now()}`, role: "user", text: q },
                      {
                        id: `a-${Date.now() + 1}`,
                        role: "assistant",
                        text: q.includes("پایپ")
                          ? "وضعیت پایپ‌لاین فروش این هفته را در نمودار زیر ببینید:"
                          : "سرنخ‌های نیازمند پیگیری فوری امروز شناسایی شدند:",
                        widget: q.includes("پایپ") ? "PIPELINE_METRIC" : "LEAD_CARD",
                      },
                    ]);
                    setAiPrompt("");
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="سوال یا دستور خود را بنویسید..."
                    className="h-11 flex-1 rounded-full border border-input bg-muted/40 px-4 text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="ارسال به دستیار"
                    className="h-11 w-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            MODALS & SLIDE-OVER SHEETS (ALL SCREENS)
        ==================================================================== */}

        {/* 1. Create Lead Dialog (Two-Column Form + Round-Robin Option) */}
        {leadFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-foreground">ثبت سرنخ جدید</h2>
                <button
                  onClick={() => setLeadFormOpen(false)}
                  className="h-8 w-8 rounded-full bg-muted flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const agentChoice = String(fd.get("agent") || "ROUND_ROBIN");
                  const assignedAgent =
                    agentChoice === "ROUND_ROBIN" ? "سارا احمدی (راند-رابین)" : agentChoice;

                  const created: Lead = {
                    id: `LD-${Date.now()}`,
                    fullName: String(fd.get("fullName") || "مشتری جدید"),
                    phone: String(fd.get("phone") || "09120001122"),
                    email: String(fd.get("email") || "lead@company.ir"),
                    company: String(fd.get("company") || "شرکت توسعه فناوری"),
                    source: (fd.get("source") as Lead["source"]) || "وب‌سایت",
                    priority: (fd.get("priority") as Lead["priority"]) || "بالا",
                    status: "جدید",
                    agent: assignedAgent,
                    agentInitials: assignedAgent.slice(0, 2),
                    createdAt: "۱۴۰۳/۰۸/۲۵",
                  };
                  setLeads((prev) => [created, ...prev]);
                  setLeadFormOpen(false);
                  showToast(`سرنخ «${created.fullName}» ثبت و به ${assignedAgent} تخصیص یافت.`);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold">نام و نام خانوادگی *</label>
                    <input
                      name="fullName"
                      required
                      placeholder="مثلاً: رضا کریمی"
                      className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">تلفن همراه (اجباری) *</label>
                    <input
                      name="phone"
                      required
                      dir="ltr"
                      placeholder="09123456789"
                      className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold text-start"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">ایمیل</label>
                    <input
                      name="email"
                      type="email"
                      dir="ltr"
                      placeholder="name@company.ir"
                      className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 text-start"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">نام سازمان / شرکت</label>
                    <input
                      name="company"
                      placeholder="نام شرکت"
                      className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">منبع ورود</label>
                    <select
                      name="source"
                      className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                    >
                      <option value="وب‌سایت">وب‌سایت</option>
                      <option value="نمایشگاه">نمایشگاه</option>
                      <option value="اینستاگرام">اینستاگرام</option>
                      <option value="معرفی">معرفی</option>
                      <option value="تبلیغات">تبلیغات</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">اولویت پیگیری</label>
                    <select
                      name="priority"
                      className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                    >
                      <option value="فوری">فوری</option>
                      <option value="بالا">بالا</option>
                      <option value="متوسط">متوسط</option>
                      <option value="پایین">پایین</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="font-bold">تخصیص به کارشناس فروش</label>
                  <select
                    name="agent"
                    className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                  >
                    <option value="ROUND_ROBIN">تخصیص خودکار راند-رابین (Round-Robin)</option>
                    <option value="سارا احمدی">سارا احمدی</option>
                    <option value="آرش کاظمی">آرش کاظمی</option>
                    <option value="مهدی نوری">مهدی نوری</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setLeadFormOpen(false)}
                    className="min-h-[42px] rounded-full border border-border px-5 text-xs font-bold"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-full bg-primary text-primary-foreground px-6 text-xs font-bold"
                  >
                    ثبت سرنخ
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 2. Atomic Convert Lead to Customer + Optional Deal Modal */}
        {convertModalLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-extrabold text-foreground">
                تبدیل سرنخ به مشتری (Atomic Convert)
              </h2>

              <div className="rounded-2xl bg-muted/60 p-3.5 border border-border text-xs space-y-1">
                <p className="font-extrabold text-foreground">{convertModalLead.fullName}</p>
                <p className="text-muted-foreground">
                  {convertModalLead.company} • {toPersianDigits(convertModalLead.phone)}
                </p>
                <span className="inline-block rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-bold">
                  ایجاد پرونده مشتری (همیشه الزامی)
                </span>
              </div>

              <label className="flex items-start gap-2.5 rounded-2xl border border-border p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={openDealOnConvert}
                  onChange={(e) => setOpenDealOnConvert(e.target.checked)}
                  className="mt-1 h-4 w-4"
                />
                <span className="text-xs font-bold text-foreground">
                  آیا برای این مشتری معامله جدید هم باز شود؟
                </span>
              </label>

              {openDealOnConvert && (
                <div className="space-y-3 text-xs">
                  <input
                    value={convertDealTitle}
                    onChange={(e) => setConvertDealTitle(e.target.value)}
                    placeholder="عنوان معامله"
                    className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={convertDealAmount}
                      onChange={(e) => setConvertDealAmount(e.target.value)}
                      dir="ltr"
                      placeholder="مبلغ (تومان)"
                      className="h-11 rounded-2xl border border-input bg-muted/40 px-3.5 font-bold text-start"
                    />
                    <select
                      value={convertDealStage}
                      onChange={(e) =>
                        setConvertDealStage(e.target.value as Deal["stageId"])
                      }
                      className="h-11 rounded-2xl border border-input bg-muted/40 px-3 font-bold"
                    >
                      <option value="initial">تماس اولیه</option>
                      <option value="present">جلسه پرزنت</option>
                      <option value="proforma">صدور پیش‌فاکتور</option>
                      <option value="negotiation">مذاکره نهایی</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setConvertModalLead(null)}
                  className="min-h-[42px] rounded-full border border-border px-4 text-xs font-bold"
                >
                  انصراف
                </button>
                <button
                  onClick={() => {
                    const newCustId = `CU-${Date.now()}`;
                    setCustomers((prev) => [
                      {
                        id: newCustId,
                        type: "PERSON",
                        fullName: convertModalLead.fullName,
                        roleTitle: "مشتری تبدیل‌شده از سرنخ",
                        phone: convertModalLead.phone,
                        email: convertModalLead.email,
                        company: convertModalLead.company,
                        status: "فعال",
                        tags: [convertModalLead.source],
                        owner: convertModalLead.agent,
                        ltv: Number(convertDealAmount) || 0,
                      },
                      ...prev,
                    ]);
                    setLeads((prev) =>
                      prev.filter((item) => item.id !== convertModalLead.id)
                    );
                    if (openDealOnConvert) {
                      setDeals((prev) => [
                        {
                          id: `DL-${Date.now()}`,
                          pipelineId: "sales",
                          stageId: convertDealStage,
                          title: convertDealTitle || `قرارداد ${convertModalLead.company}`,
                          customerId: newCustId,
                          customerName: convertModalLead.fullName,
                          companyName: convertModalLead.company,
                          amount: Number(convertDealAmount) || 350000000,
                          expectedCloseDate: "۱۴۰۳/۰۹/۲۵",
                          rottenDays: 0,
                          maxAllowedDays: 5,
                          agentName: convertModalLead.agent,
                          agentInitials: convertModalLead.agentInitials,
                          nextActivity: "تماس معارفه",
                          invoiceNumber: `PF-1403-${Math.floor(920 + Math.random() * 70)}`,
                        },
                        ...prev,
                      ]);
                    }
                    setConvertModalLead(null);
                    showToast("تبدیل به مشتری و ثبت نهایی با موفقیت انجام شد.");
                  }}
                  className="min-h-[42px] rounded-full bg-primary text-primary-foreground px-6 text-xs font-bold"
                >
                  تبدیل و ثبت نهایی
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. Deal WON Celebratory Modal */}
        {wonModalDeal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center shadow-xl space-y-4">
              <div className="mx-auto h-14 w-14 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center animate-bounce">
                <Trophy className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-extrabold text-foreground">
                تبریک! معامله با موفقیت بسته شد 🎉
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                معامله «{wonModalDeal.title}» به مبلغ{" "}
                <strong className="text-foreground">
                  {formatMoney(wonModalDeal.amount, currency)}
                </strong>{" "}
                در کارنامه فروش موفق ثبت گردید.
              </p>
              <button
                onClick={() => {
                  setDeals((prev) => prev.filter((d) => d.id !== wonModalDeal.id));
                  setWonModalDeal(null);
                  showToast("معامله به بخش فروش‌های موفق منتقل شد.");
                }}
                className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-xs font-bold"
              >
                ثبت نهایی و ادامه
              </button>
            </div>
          </div>
        )}

        {/* 4. Deal LOST Mandatory Reason Modal */}
        {lostModalDeal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-extrabold text-foreground">
                ثبت علت باخت معامله (Deal LOST)
              </h2>
              <p className="text-xs text-muted-foreground">
                انتخاب علت شکست برای معامله «{lostModalDeal.title}» الزامی است:
              </p>
              <select
                value={lostReason}
                onChange={(e) => setLostReason(e.target.value)}
                className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-4 text-xs font-bold"
              >
                <option value="قیمت بالا">قیمت بالا</option>
                <option value="خرید از رقیب">خرید از رقیب</option>
                <option value="انصراف مشتری">انصراف مشتری</option>
                <option value="عدم پاسخگویی">عدم پاسخگویی</option>
                <option value="سایر">سایر</option>
              </select>
              <textarea
                value={lostNotes}
                onChange={(e) => setLostNotes(e.target.value)}
                placeholder="توضیحات تکمیلی علت شکست معامله..."
                className="w-full min-h-[90px] rounded-2xl border border-input bg-muted/40 p-3.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setLostModalDeal(null)}
                  className="min-h-[40px] rounded-full border border-border px-4 text-xs font-bold"
                >
                  انصراف
                </button>
                <button
                  onClick={() => {
                    setDeals((prev) => prev.filter((d) => d.id !== lostModalDeal.id));
                    setLostModalDeal(null);
                    setLostNotes("");
                    showToast(`باخت معامله با علت «${lostReason}» ثبت گردید.`);
                  }}
                  className="min-h-[40px] rounded-full bg-destructive text-destructive-foreground px-5 text-xs font-bold"
                >
                  ثبت باخت معامله
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. Deal Details Sheet (کشوی جانبی پیش‌فاکتورها و کامپوزر فعالیت) */}
        {detailSheetDeal && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-background/80 backdrop-blur-sm"
              onClick={() => setDetailSheetDeal(null)}
            />
            <div className="relative z-10 w-full max-w-lg bg-card h-full border-s border-border p-6 shadow-2xl overflow-y-auto space-y-6">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-4">
                <div>
                  <span className="rounded-full bg-accent text-accent-foreground px-2.5 py-0.5 text-[10px] font-extrabold">
                    پرونده معامله فعال
                  </span>
                  <h2 className="text-lg font-extrabold text-foreground mt-1.5">
                    {detailSheetDeal.title}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {detailSheetDeal.customerName} • {detailSheetDeal.companyName}
                  </p>
                </div>
                <button
                  onClick={() => setDetailSheetDeal(null)}
                  className="h-9 w-9 rounded-full bg-muted flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-muted/50 p-3.5 border border-border">
                  <span className="text-muted-foreground block">ارزش معامله</span>
                  <span className="font-black text-sm text-foreground mt-1 block">
                    {formatMoney(detailSheetDeal.amount, currency)}
                  </span>
                </div>
                <div className="rounded-2xl bg-muted/50 p-3.5 border border-border">
                  <span className="text-muted-foreground block">موعد بسته شدن</span>
                  <span className="font-extrabold text-sm text-foreground mt-1 block">
                    {detailSheetDeal.expectedCloseDate}
                  </span>
                </div>
              </div>

              {/* Proforma Invoices Section */}
              <div className="rounded-2xl border border-border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                    <Receipt className="h-4 w-4" />
                    پیش‌فاکتورهای صادرشده
                  </h3>
                  <button
                    onClick={() =>
                      showToast(`پیش‌فاکتور جدید برای «${detailSheetDeal.title}» صادر شد.`)
                    }
                    className="text-xs font-bold underline"
                  >
                    + صدور پیش‌فاکتور جدید
                  </button>
                </div>
                <div className="rounded-xl bg-muted/40 p-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">پیش‌فاکتور شماره {detailSheetDeal.invoiceNumber}</p>
                    <p className="text-[11px] text-muted-foreground">
                      مبلغ: {formatMoney(detailSheetDeal.amount, currency)}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-bold">
                    تاییدشده
                  </span>
                </div>
              </div>

              {/* Quick Activity Composer inside Deal Sheet */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold">ثبت یادداشت سریع در پرونده معامله</h3>
                <textarea
                  value={sheetNoteInput}
                  onChange={(e) => setSheetNoteInput(e.target.value)}
                  placeholder="نتیجه مذاکره اخیر این معامله را بنویسید..."
                  className="w-full min-h-[90px] rounded-2xl border border-input bg-muted/40 p-3 text-xs"
                />
                <button
                  onClick={() => {
                    if (!sheetNoteInput.trim()) return;
                    setSheetNoteInput("");
                    showToast("یادداشت در پرونده معامله ثبت شد.");
                  }}
                  className="min-h-[40px] rounded-full bg-primary text-primary-foreground px-5 text-xs font-bold"
                >
                  ثبت یادداشت معامله
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 6. New Deal Dialog */}
        {newDealDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-extrabold text-foreground">ایجاد معامله جدید</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const created: Deal = {
                    id: `DL-${Date.now()}`,
                    pipelineId: selectedPipeline,
                    stageId: newDealStageDefault,
                    title: String(fd.get("title") || "قرارداد جدید سازمانی"),
                    customerId: "CU-1",
                    customerName: String(fd.get("customerName") || "امیرحسین رضایی"),
                    companyName: String(fd.get("companyName") || "گروه فناوری نوین"),
                    amount: Number(fd.get("amount")) || 500000000,
                    expectedCloseDate: "۱۴۰۳/۰۹/۲۸",
                    rottenDays: 0,
                    maxAllowedDays: 5,
                    agentName: "آرش کاظمی",
                    agentInitials: "آک",
                    nextActivity: "تماس پیگیری اولیه",
                    invoiceNumber: `PF-1403-${Math.floor(930 + Math.random() * 60)}`,
                  };
                  setDeals((prev) => [created, ...prev]);
                  setNewDealDialogOpen(false);
                  showToast("معامله جدید به پایپ‌لاین اضافه شد.");
                }}
                className="space-y-3 text-xs"
              >
                <input
                  name="title"
                  required
                  placeholder="عنوان معامله (مثلاً: خرید اشتراک سازمانی)"
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                />
                <input
                  name="customerName"
                  required
                  placeholder="نام مشتری"
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                />
                <input
                  name="companyName"
                  placeholder="نام شرکت"
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                />
                <input
                  name="amount"
                  dir="ltr"
                  defaultValue="480000000"
                  placeholder="مبلغ معامله (تومان)"
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold text-start"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setNewDealDialogOpen(false)}
                    className="min-h-[40px] rounded-full border border-border px-4 font-bold"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-full bg-primary text-primary-foreground px-6 font-bold"
                  >
                    ایجاد معامله
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 7. New Task Dialog */}
        {newTaskDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-extrabold text-foreground">تعریف وظیفه جدید</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const created: CalendarTask = {
                    id: `TSK-${Date.now()}`,
                    title: String(fd.get("title") || "پیگیری تلفنی مشتری"),
                    type: (fd.get("type") as CalendarTask["type"]) || "CALL",
                    relatedEntity: String(fd.get("related") || "گروه فناوری اطلاعات نوین"),
                    dayOfMonth: selectedShamsiDay,
                    dueTime: String(fd.get("time") || "۱۲:۰۰"),
                    smsReminder: Boolean(fd.get("smsReminder")),
                    completed: false,
                    assignee: String(fd.get("assignee") || "آرش کاظمی"),
                  };
                  setTasks((prev) => [created, ...prev]);
                  setNewTaskDialogOpen(false);
                  showToast("وظیفه جدید در تقویم شمسی ثبت شد.");
                }}
                className="space-y-3 text-xs"
              >
                <input
                  name="title"
                  required
                  placeholder="عنوان وظیفه..."
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    name="type"
                    className="h-11 rounded-2xl border border-input bg-muted/40 px-3 font-bold"
                  >
                    <option value="CALL">تماس</option>
                    <option value="MEETING">جلسه</option>
                    <option value="FOLLOWUP">پیگیری</option>
                    <option value="NOTE">یادداشت</option>
                  </select>
                  <input
                    name="time"
                    defaultValue="۱۴:۳۰"
                    placeholder="ساعت موعد"
                    className="h-11 rounded-2xl border border-input bg-muted/40 px-3 font-bold"
                  />
                </div>
                <input
                  name="related"
                  defaultValue="گروه فناوری اطلاعات نوین"
                  placeholder="مشتری یا معامله مرتبط"
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                />
                <select
                  name="assignee"
                  className="h-11 w-full rounded-2xl border border-input bg-muted/40 px-3.5 font-bold"
                >
                  <option value="آرش کاظمی">انتساب به: آرش کاظمی</option>
                  <option value="سارا احمدی">انتساب به: سارا احمدی</option>
                  <option value="مهدی نوری">انتساب به: مهدی نوری</option>
                </select>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" name="smsReminder" defaultChecked />
                  <span>ارسال هشدار پیامکی ۱۵ دقیقه قبل از موعد</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setNewTaskDialogOpen(false)}
                    className="min-h-[40px] rounded-full border border-border px-4 font-bold"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-full bg-primary text-primary-foreground px-6 font-bold"
                  >
                    ذخیره وظیفه
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 4. SEMANTIC DESIGN TOKENS & VAZIRMATN TYPOGRAPHY STYLESHEET
// ============================================================================
function ThemeStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&display=swap');

      :root {
        --background: 210 20% 97%;
        --foreground: 222 25% 10%;
        --card: 0 0% 100%;
        --card-foreground: 222 25% 10%;
        --popover: 0 0% 100%;
        --popover-foreground: 222 25% 10%;
        --primary: 222 25% 10%;
        --primary-foreground: 0 0% 98%;
        --secondary: 210 16% 93%;
        --secondary-foreground: 222 25% 12%;
        --muted: 210 18% 95%;
        --muted-foreground: 215 14% 45%;
        --accent: 82 72% 52%;
        --accent-foreground: 222 25% 10%;
        --destructive: 0 72% 51%;
        --destructive-foreground: 0 0% 98%;
        --border: 214 20% 90%;
        --input: 214 20% 88%;
        --ring: 222 25% 10%;
      }

      .dark {
        --background: 222 28% 7%;
        --foreground: 210 20% 96%;
        --card: 222 25% 11%;
        --card-foreground: 210 20% 96%;
        --popover: 222 25% 11%;
        --popover-foreground: 210 20% 96%;
        --primary: 0 0% 98%;
        --primary-foreground: 222 28% 8%;
        --secondary: 220 20% 16%;
        --secondary-foreground: 210 20% 96%;
        --muted: 220 20% 15%;
        --muted-foreground: 215 15% 63%;
        --accent: 82 72% 52%;
        --accent-foreground: 222 28% 8%;
        --destructive: 0 65% 55%;
        --destructive-foreground: 0 0% 98%;
        --border: 220 20% 18%;
        --input: 220 20% 18%;
        --ring: 82 72% 52%;
      }

      .font-vazirmatn {
        font-family: 'Vazirmatn', system-ui, -apple-system, sans-serif;
      }

      .bg-background { background-color: hsl(var(--background)); }
      .bg-background\/80 { background-color: hsl(var(--background) / 0.8); }
      .bg-card { background-color: hsl(var(--card)); }
      .bg-card\/95 { background-color: hsl(var(--card) / 0.95); }
      .bg-card\/20 { background-color: hsl(var(--card) / 0.2); }
      .bg-popover { background-color: hsl(var(--popover)); }
      .bg-primary { background-color: hsl(var(--primary)); }
      .bg-secondary { background-color: hsl(var(--secondary)); }
      .bg-muted { background-color: hsl(var(--muted)); }
      .bg-muted\/30 { background-color: hsl(var(--muted) / 0.3); }
      .bg-muted\/40 { background-color: hsl(var(--muted) / 0.4); }
      .bg-muted\/50 { background-color: hsl(var(--muted) / 0.5); }
      .bg-muted\/60 { background-color: hsl(var(--muted) / 0.6); }
      .bg-accent { background-color: hsl(var(--accent)); }
      .bg-destructive { background-color: hsl(var(--destructive)); }

      .text-foreground { color: hsl(var(--foreground)); }
      .text-popover-foreground { color: hsl(var(--popover-foreground)); }
      .text-primary-foreground { color: hsl(var(--primary-foreground)); }
      .text-secondary-foreground { color: hsl(var(--secondary-foreground)); }
      .text-muted-foreground { color: hsl(var(--muted-foreground)); }
      .text-accent-foreground { color: hsl(var(--accent-foreground)); }
      .text-destructive-foreground { color: hsl(var(--destructive-foreground)); }

      .border-border { border-color: hsl(var(--border)); }
      .border-input { border-color: hsl(var(--input)); }
      .border-primary { border-color: hsl(var(--primary)); }
      .ring-ring { --tw-ring-color: hsl(var(--ring)); }
      .ring-card { --tw-ring-color: hsl(var(--card)); }

      .stroke-foreground { stroke: hsl(var(--foreground)); }
      .stroke-border { stroke: hsl(var(--border)); }
      .fill-card { fill: hsl(var(--card)); }
    `}</style>
  );
}