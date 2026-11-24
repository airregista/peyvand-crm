from app.ai.registry import CRMToolDefinition, crm_tool_registry
from app.ai.tools.activities import (
    ListActivitiesInput,
    StageCreateActivityInput,
    StageCompleteActivityInput,
    list_my_activities,
    stage_create_activity,
    stage_complete_activity,
)
from app.ai.tools.kpis import (
    ManagerKpisInput,
    AgentPersonalKpisInput,
    get_manager_kpis,
    get_agent_personal_kpis,
    get_kpi_tool,
)
from app.ai.tools.leads import (
    SearchLeadsInput,
    StageLeadConvertInput,
    StageCreateLeadInput,
    CreateLeadInput,
    GetUnassignedLeadsInput,
    search_leads,
    stage_lead_convert,
    stage_create_lead,
    create_lead,
    get_unassigned_leads,
)
from app.ai.tools.deals import (
    GetPipelineSummaryInput,
    ListDealsByStageInput,
    SearchDealsInput,
    StageDealUpdateInput,
    get_pipeline_summary,
    list_deals_by_stage,
    search_deals,
    stage_deal_update,
)
from app.ai.tools.customers import (
    SearchCustomersInput,
    GetCustomerDossierInput,
    search_customers,
    get_customer_dossier,
)
from app.ai.tools.insights import (
    SmartRecommendationsInput,
    get_smart_recommendations,
)

# 1. Activity Tools
crm_tool_registry.register(
    CRMToolDefinition(
        name="list_my_activities",
        description="استعلام و نمایش فهرست وظایف و فعالیت‌های زمان‌بندی شده کاربر با امکان فیلتر بازه زمانی (امروز، این هفته، این ماه، معوق). این ابزار صرفاً عملیات خواندن انجام می‌دهد.",
        args_schema=ListActivitiesInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=list_my_activities,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="stage_create_activity",
        description="آماده‌سازی و استیجینگ ثبت یک تسک، تماس یا جلسه کاری جدید برای تأیید کاربر (Human-in-the-Loop). داده‌ای در دیتابیس ثبت نمی‌کند.",
        args_schema=StageCreateActivityInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=True,
        handler=stage_create_activity,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="stage_complete_activity",
        description="آماده‌سازی و استیجینگ تکمیل یک وظیفه یا فعالیت برای تأیید کاربر (Human-in-the-Loop).",
        args_schema=StageCompleteActivityInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=True,
        handler=stage_complete_activity,
    )
)

# 2. KPI & Financial Tools
crm_tool_registry.register(
    CRMToolDefinition(
        name="get_manager_kpis",
        description="گزارش مجموع درآمد محقق‌شده و ارزش پایپ‌لاین کل شرکت. دسترسی اختصاصی مدیران فروش و ادمین.",
        args_schema=ManagerKpisInput,
        allowed_roles={"admin", "sales_manager"},
        is_mutating=False,
        handler=get_manager_kpis,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="get_agent_personal_kpis",
        description="گزارش شاخص‌های عملکرد و فروش شخصی کارشناس (معاملات باز و فعالیت‌های انجام‌شده).",
        args_schema=AgentPersonalKpisInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=get_agent_personal_kpis,
    )
)

# 3. Lead Tools
crm_tool_registry.register(
    CRMToolDefinition(
        name="search_leads",
        description="جستجوی سرنخ‌های فروش بر اساس نام، شماره تماس یا نام شرکت و دریافت جزئیات اولویت و وضعیت.",
        args_schema=SearchLeadsInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=search_leads,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="stage_lead_convert",
        description="آماده‌سازی و استیجینگ تبدیل سرنخ به مشتری و معامله برای تأیید کاربر (Human-in-the-Loop).",
        args_schema=StageLeadConvertInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=True,
        handler=stage_lead_convert,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="stage_create_lead",
        description="آماده‌سازی و استیجینگ ثبت سرنخ جدید در سیستم CRM پیوند برای تأیید کاربر (Human-in-the-Loop).",
        args_schema=StageCreateLeadInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=True,
        handler=stage_create_lead,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="create_lead",
        description="آماده‌سازی و استیجینگ ثبت سرنخ جدید در سیستم CRM پیوند برای تأیید کاربر (Human-in-the-Loop).",
        args_schema=CreateLeadInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=True,
        handler=stage_create_lead,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="get_unassigned_leads",
        description="دریافت سرنخ‌های بدون مسئول جهت توزیع و ارجاع در تیم فروش. ویژه مدیران و ادمین.",
        args_schema=GetUnassignedLeadsInput,
        allowed_roles={"admin", "sales_manager"},
        is_mutating=False,
        handler=get_unassigned_leads,
    )
)

# 4. Deal Tools
crm_tool_registry.register(
    CRMToolDefinition(
        name="get_pipeline_summary",
        description="مشاهده خلاصه وضعیت پایپ‌لاین فروش و مجموع ارزش معاملات در هر مرحله.",
        args_schema=GetPipelineSummaryInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=get_pipeline_summary,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="list_deals_by_stage",
        description="فهرست معاملات فعال در یک مرحله خاص از پایپ‌لاین فروش.",
        args_schema=ListDealsByStageInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=list_deals_by_stage,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="search_deals",
        description="جستجوی معاملات بر اساس عنوان، مرحله یا وضعیت (OPEN, WON, LOST) با رعایت امنیت سطح سطر RLS.",
        args_schema=SearchDealsInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=search_deals,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="stage_deal_update",
        description="آماده‌سازی و استیجینگ انتقال یا تغییر مرحله یک معامله برای تأیید کاربر (Human-in-the-Loop).",
        args_schema=StageDealUpdateInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=True,
        handler=stage_deal_update,
    )
)

# 5. Customer Dossier Tools
crm_tool_registry.register(
    CRMToolDefinition(
        name="search_customers",
        description="جستجوی مشتریان بر اساس نام، تلفن، ایمیل یا نام شرکت با امنیت سطح سطر RLS.",
        args_schema=SearchCustomersInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=search_customers,
    )
)

crm_tool_registry.register(
    CRMToolDefinition(
        name="get_customer_dossier",
        description="مشاهده پرونده کامل ۳۶۰ درجه مشتری شامل معاملات مرتبط و فعالیت‌های اخیر.",
        args_schema=GetCustomerDossierInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=get_customer_dossier,
    )
)

# 6. Proactive Recommendations & Insights
crm_tool_registry.register(
    CRMToolDefinition(
        name="get_smart_recommendations",
        description="استخراج توصیه‌ها و پیشنهادات هوشمند CRM بر اساس وظایف معوق و معاملات راکد برای کاربر جاری.",
        args_schema=SmartRecommendationsInput,
        allowed_roles={"admin", "sales_manager", "sales_agent"},
        is_mutating=False,
        handler=get_smart_recommendations,
    )
)
