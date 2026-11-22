# Contract: Reporting & Analytics API (Date Range Filters & CSV Export)

## 1. Manager KPIs with Date Range (شاخص‌های کلیدی با فیلتر زمانی)

- **Endpoint**: `GET /api/v1/reporting/kpi`
- **Auth**: `admin`, `sales_manager` (`require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])`).
- **Query Params**:
  - `from_date` (optional, ISO datetime string): ابتدای بازه تاریخی
  - `to_date` (optional, ISO datetime string): انتهای بازه تاریخی

### Response:
```json
{
  "total_won_revenue": 1450000000.0,
  "total_pipeline_value": 736000000.0,
  "won_deals_count": 14,
  "lost_deals_count": 5,
  "win_rate_percentage": 73.7,
  "active_leads_count": 28,
  "total_customers_count": 14535,
  "date_range": {
    "from_date": "2026-11-01T00:00:00Z",
    "to_date": "2026-11-30T23:59:59Z"
  },
  "monthly_trend": [
    {
      "period": "2026-09",
      "label": "شهریور",
      "won_revenue": 920000000.0,
      "won_deals_count": 9
    },
    {
      "period": "2026-10",
      "label": "مهر",
      "won_revenue": 1150000000.0,
      "won_deals_count": 11
    },
    {
      "period": "2026-11",
      "label": "آبان",
      "won_revenue": 1450000000.0,
      "won_deals_count": 14
    }
  ]
}
```

*قاعده روند فروش ماهانه (FR-016)*:
فیلد `monthly_trend` داده‌های تجمیعی تفکیک‌شده بر اساس بازه‌های ماهانه برای معاملات برنده (`DealStatus.WON`) را برمی‌گرداند تا برای رسم نمودار روند SVG در صفحه گزارشات استفاده شود. مقدار `period` در قالب استاندارد ISO `YYYY-MM` و مقدار `label` نام ماه به زبان فارسی است.

*قاعده یکسان‌سازی ارزش پایپ‌لاین (FR-012)*:
مقدار `total_pipeline_value` دقیقاً برابر است با مجموع ارزش معاملات فعال باز (`status == DealStatus.OPEN` و `deleted_at IS NULL`) که با عدد نمایش‌داده‌شده در بورد فروش (`/deals/board`) کاملاً منطبق است.

---

## 2. Agent Leaderboard with Date Range & Filter

- **Endpoint**: `GET /api/v1/reporting/agent-performance`
- **Auth**: `admin`, `sales_manager`.
- **Query Params**:
  - `from_date` (optional, ISO datetime string)
  - `to_date` (optional, ISO datetime string)
  - `hide_zero_activity` (optional bool, default false)

### Response (`List[AgentPerformanceResponse]`):
```json
[
  {
    "agent_id": "u1a2b3c4-...",
    "full_name": "امیرحسین رضایی",
    "phone": "09121111111",
    "won_revenue": 850000000.0,
    "won_deals_count": 8,
    "win_rate_percentage": 80.0,
    "completed_activities_count": 24
  }
]
```

---

## 3. Performance Report CSV Export (خروجی اکسل گزارش عملکرد)

- **Endpoint**: `GET /api/v1/reporting/export`
- **Auth**: `admin`, `sales_manager`.
- **Query Params**: `from_date`, `to_date`.
- **Response Headers**:
  - `Content-Type: text/csv; charset=utf-8-sig`
  - `Content-Disposition: attachment; filename="peyvand_performance_report.csv"`
- **Columns**:
  `نام کارشناس`, `شماره تماس`, `مبلغ فروش قطعی (تومان)`, `تعداد معامله برنده`, `نرخ برد (درصد)`, `تعداد فعالیت‌های انجام‌شده`
