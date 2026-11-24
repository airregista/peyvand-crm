# Generative UI Contracts & Components

**Branch**: `018-autonomous-role-ai-assistant` | **Feature Directory**: `specs/018-autonomous-role-ai-assistant`

## 1. Design & Architectural Constraints
- **Zero Raw HTML Tags**: 100% composed using shadcn/ui primitives (`@/components/ui/`): `Card`, `Badge`, `Button`, `Table`, `Dialog`, `Sheet`, `Accordion`, `Collapsible`, `ScrollArea`.
- **Zero Emojis**: Strictly prohibited. All visual icons MUST use `lucide-react` components (`Calendar`, `CheckCircle2`, `AlertCircle`, `User`, `TrendingUp`, `Sparkles`, `Clock`, `ArrowRight`, `Lock`).
- **Typography & Directionality**: Strictly Vazirmatn font (`font-vazirmatn`) and native RTL (`dir="rtl"`).

---

## 2. Widget Registry & Data Contracts

### 2.1 `TASK_LIST_CARD`
Displays a list of scheduled activities/tasks returned by query tools without modifying data.
```typescript
interface TaskListCardProps {
  data: {
    activities: Array<{
      id: string;
      title: string;
      type: "CALL" | "MEETING" | "TASK";
      due_date: string;
      due_jalali?: string;
      is_done: boolean;
      priority?: "LOW" | "MEDIUM" | "HIGH";
    }>;
    total_count: number;
  };
  onCompleteTask?: (id: string) => Promise<void>;
}
```

### 2.2 `TASK_ACTION_CARD` (Human-in-the-Loop Confirmation)
Displays a staged activity creation, activity completion, lead conversion, or deal stage update for user review before committing to the database.
```typescript
interface TaskActionCardProps {
  data: {
    action_type: "CREATE_ACTIVITY" | "COMPLETE_ACTIVITY" | "CONVERT_LEAD" | "UPDATE_DEAL_STAGE";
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
```

### 2.3 `LEAD_CARD` & `LEAD_BATCH_CARD`
Displays lead dossier with contact details and one-click convert/view triggers.
```typescript
interface LeadCardProps {
  data: {
    leads: Array<{
      id: string;
      full_name: string;
      phone: string;
      company_name?: string;
      source?: string;
      priority: string;
      status: string;
    }>;
  };
  onConvertLead?: (leadId: string) => Promise<void>;
}
```

### 2.4 `PIPELINE_METRIC`
Displays executive or managerial revenue, pipeline value, and deal counts.
```typescript
interface PipelineMetricProps {
  data: {
    won_revenue: number | null;
    pipeline_value: number | null;
    currency: string;
    stage_breakdown?: Record<string, number>;
    note?: string;
  };
}
```

### 2.5 `ACCESS_RESTRICTED_CARD`
Displays when a `sales_agent` attempts to access company-wide financials or peer metrics.
```typescript
interface AccessRestrictedCardProps {
  data: {
    required_role: "sales_manager" | "admin";
    current_role: "sales_agent";
    reason: string;
  };
}
```
*Visual components: Uses `Lock` and `ShieldAlert` from `lucide-react`, shadcn `Card`, `Badge variant="destructive"`, and clear Persian advisory text.*

### 2.6 `REASONING_ACCORDION`
Collapsible disclosure rendered above assistant responses containing the ReAct chain-of-thought.
```typescript
interface ReasoningAccordionProps {
  trace: string;
}
```
*Visual components: Uses `Sparkles` or `BrainCircuit` from `lucide-react`, shadcn `Collapsible` / `CollapsibleTrigger` / `CollapsibleContent`, collapsed by default.*

### 2.7 `DEAL_PIPELINE_CARD`
Displays deals grouped by pipeline stage with deal values, close dates, and contact summaries.
```typescript
interface DealPipelineCardProps {
  data: {
    stage: string;
    stage_name_fa: string;
    deals: Array<{
      id: string;
      title: string;
      value: number;
      currency: string;
      company_name?: string;
      expected_close_date?: string;
      status: string;
    }>;
    total_stage_value: number;
  };
  onViewDeal?: (dealId: string) => void;
}
```
*Visual components: Uses `Briefcase`, `Calendar`, and `TrendingUp` from `lucide-react`, shadcn `Card`, `Badge`, and Jalali currency formatting.*

### 2.8 `CUSTOMER_SUMMARY_CARD`
Displays a comprehensive 360-degree customer profile with contact information, active deals, and recent activities.
```typescript
interface CustomerSummaryCardProps {
  data: {
    customer_id: string;
    full_name: string;
    phone: string;
    email?: string;
    company_name?: string;
    total_deal_value: number;
    active_deals_count: number;
    recent_activities: Array<{
      title: string;
      type: "CALL" | "MEETING" | "TASK";
      date: string;
      is_done: boolean;
    }>;
  };
  onViewCustomerDossier?: (customerId: string) => void;
}
```
*Visual components: Uses `User`, `Building`, `Phone`, `Mail` from `lucide-react`, shadcn `Card`, `Badge`, and activity timeline items.*

### 2.9 `RECOMMENDATION_CARD`
Displays AI-generated proactive recommendations and follow-up prompts for sales representatives and managers.
```typescript
interface RecommendationCardProps {
  data: {
    title: string;
    description: string;
    severity: "INFO" | "WARNING" | "OPPORTUNITY";
    action_label?: string;
    action_prompt?: string;
  };
  onActionClick?: (actionPrompt: string) => void;
}
```
*Visual components: Uses `Lightbulb`, `ArrowRight`, `Sparkles` from `lucide-react`, shadcn `Card`, `Button variant="outline"`.*
