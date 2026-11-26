// Mirrors backend/app/schemas/*.py — keep in sync (backend is source of truth)
// Datetimes arrive as ISO strings over the wire.

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// backend/app/schemas/customer.py::CustomerResponse
export interface CustomerResponse {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role_title: string | null;
  company_id: string | null;
  source: string;
  tags: string[];
  custom_fields: Record<string, unknown>;
  owner_id: string;
  company?: CompanyResponse | null;
  interactions?: TimelineEntry[];
  created_at: string;
  updated_at: string;
}

// backend/app/schemas/customer.py::CustomerTimelineResponse
export interface TimelineEntry {
  id: string;
  customer_id: string;
  type: string;
  title: string;
  detail: string;
  author_id: string | null;
  created_at: string;
}

// backend/app/schemas/customer.py::CompanyResponse
export interface CompanyResponse {
  id: string;
  name: string;
  industry: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

// backend/app/schemas/lead.py::LeadResponse
export interface LeadResponse {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  company_name: string | null;
  source: string;
  status: string;
  priority: string;
  notes: string | null;
  custom_fields: Record<string, unknown>;
  assigned_to_id: string | null;
  assigned_to_name?: string | null;
  converted_customer_id: string | null;
  lost_reason: string | null;
  assigned_to?: { full_name: string } | null;
  created_at: string;
  updated_at: string;
}

// backend/app/schemas/deal.py::DealResponse
export interface DealResponse {
  id: string;
  title: string;
  value: number;
  currency: string;
  status: string;
  pipeline_id: string | null;
  stage_id: string | null;
  customer_id: string;
  owner_id: string;
  lost_reason_category: string | null;
  lost_reason_notes: string | null;
  last_activity_at: string;
  is_rotten: boolean;
  customer?: CustomerResponse | null;
  owner?: { id: string; full_name: string } | null;
  expected_close_date: string | null;
  created_at: string;
  updated_at: string;
}

// backend/app/schemas/deal.py::PipelineBoardStage / PipelineBoardResponse
export interface BoardStage {
  stage: {
    id: string;
    pipeline_id: string;
    title: string;
    order_index: number;
    win_probability: number;
    rotten_days: number;
    color_token: string;
  };
  total_value: number;
  deal_count: number;
  deals: BoardDealResponse[];
}
export interface BoardDealResponse {
  id: string;
  title: string;
  value: number;
  currency: string;
  status: string;
  stage_id: string | null;
  customer_id: string;
  customer?: { id: string; name: string; company_name: string | null } | null;
  owner_id: string;
  last_activity_at: string;
  is_rotten: boolean;
}
export interface BoardResponse {
  pipeline_id: string;
  pipeline_title: string;
  total_pipeline_value: number;
  total_deal_count: number;
  stages: BoardStage[];
}

// backend/app/schemas/activity.py::ActivityResponse
export interface ActivityResponse {
  id: string;
  title: string;
  type: string;
  due_date: string;
  is_done: boolean;
  customer_id: string | null;
  deal_id: string | null;
  lead_id: string | null;
  note: string | null;
  assigned_to_id: string;
  assigned_to?: { full_name: string } | null;
  created_at: string;
  updated_at: string;
}

// backend/app/api/trash.py::list_trash_items item dict
export interface TrashItem {
  id: string;
  entity_type: string;
  title: string;
  detail: string;
  deleted_at: string | null;
}
