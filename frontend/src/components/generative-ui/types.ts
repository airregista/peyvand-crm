/**
 * Generative UI Type Contracts
 * Feature 018: Autonomous Role-Aware AI Assistant & Generative UI
 * Adheres strictly to Constitution v1.5.0: zero raw HTML, zero emojis, Lucide icons.
 */

export type GenerativeWidgetType =
  | "TASK_LIST_CARD"
  | "TASK_ACTION_CARD"
  | "LEAD_CARD"
  | "LEAD_BATCH_CARD"
  | "PIPELINE_METRIC"
  | "ACCESS_RESTRICTED_CARD"
  | "REASONING_ACCORDION"
  | "DEAL_PIPELINE_CARD"
  | "CUSTOMER_SUMMARY_CARD"
  | "RECOMMENDATION_CARD";

export interface TaskActivityItem {
  id: string;
  title: string;
  type: "CALL" | "MEETING" | "TASK";
  due_date: string;
  due_jalali?: string;
  is_done: boolean;
  priority?: "LOW" | "MEDIUM" | "HIGH";
}

export interface TaskListCardProps {
  data: {
    activities: TaskActivityItem[];
    total_count: number;
  };
  onCompleteTask?: (id: string, title?: string) => Promise<void> | void;
}

export interface TaskActionCardProps {
  data: {
    action_type: "CREATE_ACTIVITY" | "COMPLETE_ACTIVITY" | "CONVERT_LEAD" | "UPDATE_DEAL_STAGE" | "CREATE_LEAD";
    title: string;
    type?: "CALL" | "MEETING" | "TASK";
    due_date?: string;
    due_jalali?: string;
    staged_params: Record<string, any>;
    status: "pending_confirmation" | "confirmed" | "cancelled";
  };
  onConfirm: (actionType: string, stagedParams: Record<string, any>) => Promise<void>;
  onCancel: () => void;
}

export interface LeadItem {
  id: string;
  full_name: string;
  phone: string;
  company_name?: string;
  source?: string;
  priority: string;
  status: string;
}

export interface LeadCardProps {
  data: {
    leads: LeadItem[];
  };
  onConvertLead?: (leadId: string, leadName?: string) => Promise<void> | void;
  onViewLead?: (leadId: string) => void;
}

export interface PipelineMetricProps {
  data: {
    won_revenue: number | null;
    pipeline_value: number | null;
    currency: string;
    stage_breakdown?: Record<string, number>;
    note?: string;
  };
  onViewPipeline?: () => void;
}

export interface AccessRestrictedCardProps {
  data: {
    required_role: "sales_manager" | "admin";
    current_role: "sales_agent";
    reason: string;
  };
}

export interface ReasoningAccordionProps {
  trace: string;
}

export interface DealItem {
  id: string;
  title: string;
  value: number;
  currency: string;
  company_name?: string;
  expected_close_date?: string;
  status: string;
}

export interface DealPipelineCardProps {
  data: {
    stage: string;
    stage_name_fa: string;
    deals: DealItem[];
    total_stage_value: number;
    available_stages?: Array<{ id: string; title: string; order_index: number }>;
  };
  onViewDeal?: (dealId: string) => void;
  onUpdateDealStage?: (dealId: string, dealTitle?: string) => Promise<void> | void;
}

export interface CustomerSummaryActivity {
  title: string;
  type: "CALL" | "MEETING" | "TASK";
  date: string;
  is_done: boolean;
}

export interface CustomerSummaryCardProps {
  data: {
    customer_id: string;
    full_name: string;
    phone: string;
    email?: string;
    company_name?: string;
    total_deal_value: number;
    active_deals_count: number;
    recent_activities: CustomerSummaryActivity[];
  };
  onViewCustomerDossier?: (customerId: string) => void;
}

export interface RecommendationCardProps {
  data: {
    title: string;
    description: string;
    severity: "INFO" | "WARNING" | "OPPORTUNITY";
    action_label?: string;
    action_prompt?: string;
  };
  onActionClick?: (actionPrompt: string) => void;
}

export type GenerativeWidgetProps =
  | { type: "TASK_LIST_CARD"; payload: TaskListCardProps["data"] }
  | { type: "TASK_ACTION_CARD"; payload: TaskActionCardProps["data"] }
  | { type: "LEAD_CARD" | "LEAD_BATCH_CARD"; payload: LeadCardProps["data"] }
  | { type: "PIPELINE_METRIC"; payload: PipelineMetricProps["data"] }
  | { type: "ACCESS_RESTRICTED_CARD"; payload: AccessRestrictedCardProps["data"] }
  | { type: "DEAL_PIPELINE_CARD"; payload: DealPipelineCardProps["data"] }
  | { type: "CUSTOMER_SUMMARY_CARD"; payload: CustomerSummaryCardProps["data"] }
  | { type: "RECOMMENDATION_CARD"; payload: RecommendationCardProps["data"] };
