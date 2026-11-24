# Data Model & Storage Specification: Autonomous Role-Aware AI Assistant

**Branch**: `018-autonomous-role-ai-assistant` | **Feature Directory**: `specs/018-autonomous-role-ai-assistant`

## 1. Database Schema (PostgreSQL via SQLAlchemy 2.0 Async)

### Table: `ai_chat_sessions`
Represents an isolated, persistent conversation thread owned by an authenticated CRM user.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, default `uuid.uuid4` | Unique session identifier |
| `user_id` | `UUID` | Foreign Key (`users.id`, `ON DELETE CASCADE`), Indexed | Session owner |
| `title` | `VARCHAR(255)` | Not Null, Default: `'گفتگوی جدید'` | Persian session title |
| `summary` | `TEXT` | Nullable | Rolling condensed summary of older messages |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | Not Null, UTC | Creation timestamp |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | Not Null, UTC | Last activity timestamp |

**Indexes**:
- `ix_ai_chat_sessions_user_id` on `(user_id)`
- `ix_ai_chat_sessions_user_updated` on `(user_id, updated_at DESC)`

**Relationships**:
- `user`: `ManyToOne` relationship to `User`
- `messages`: `OneToMany` relationship to `AiChatMessage` (`cascade="all, delete-orphan"`, ordered by `created_at ASC`)

---

### Table: `ai_chat_messages`
Stores individual conversation turns, intermediate reasoning traces, and Generative UI payloads.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, default `uuid.uuid4` | Message turn identifier |
| `session_id` | `UUID` | Foreign Key (`ai_chat_sessions.id`, `ON DELETE CASCADE`), Indexed | Parent chat session |
| `role` | `VARCHAR(20)` | Not Null | `user`, `assistant`, or `system` |
| `content` | `TEXT` | Not Null | Persian narration text / user prompt |
| `widget_type` | `VARCHAR(50)` | Nullable | Canonical Generative UI widget identifier |
| `widget_payload` | `JSONB` | Nullable | Strongly-typed widget data & action metadata |
| `reasoning_trace` | `TEXT` | Nullable | Collapsible step-by-step reasoning trace |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | Not Null, UTC | Timestamp of the message turn |

**Indexes**:
- `ix_ai_chat_messages_session_id` on `(session_id)`
- `ix_ai_chat_messages_session_created` on `(session_id, created_at ASC)`

---

## 2. In-Memory & Execution State Models

### LangGraph Agent State (`AgentSessionState`)
Execution context passed across nodes in the ReAct execution graph.

```python
from typing import Annotated, Any, TypedDict
from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User

class AgentSessionState(TypedDict, total=False):
    # Session metadata
    session_id: str
    user_id: str
    user_role: str
    user_name: str
    
    # Request-scoped services (never persisted in chat tables)
    db: AsyncSession
    current_user: User
    
    # Conversational messages with LangGraph reducer
    messages: Annotated[list[BaseMessage], add_messages]
    rolling_summary: str | None        # Condensed summary of older messages
    
    # ReAct execution control & observability
    iteration_count: int               # Capped at 10 (FR-001)
    reasoning_steps: list[str]         # Collapsible thought steps
    tool_audit_logs: list[dict[str, Any]] # Audit logs per FR-017
    
    # Action staging & UI delivery (FR-018)
    staged_action: dict[str, Any] | None    # For Human-in-the-Loop mutations
    widget_type: str | None
    widget_data: dict[str, Any] | None
    final_text: str
```

---

## 3. Tool Definition & Registry Schema

```python
@dataclass
class CRMToolDefinition:
    name: str
    description: str
    args_schema: type[BaseModel]
    allowed_roles: set[str]  # e.g., {"admin", "sales_manager", "sales_agent"}
    is_mutating: bool        # True requires Human-in-the-Loop staging
    handler: Callable
```

---

## 4. Lifecycle & State Transitions

### Conversation & Session Lifecycle
```text
[User clicks "+ گفتگوی جدید"]
         │
         ▼
[POST /api/v1/ai/sessions] ───► New row in ai_chat_sessions (title="گفتگوی جدید")
         │
         ▼
[User sends prompt] ───► Append User Message to ai_chat_messages
         │
         ▼
[LangGraph ReAct Execution]
   ├── Step 1: Load last 10 messages (Sliding Window)
   ├── Step 2: Bind role-authorized tools only
   ├── Step 3: ReAct cycle (max 10 iterations)
   └── Step 4: Generate Persian response + Generative UI payload + Reasoning trace
         │
         ▼
[Append Assistant Message to ai_chat_messages]
         │
         ▼
[First turn async background task: Generate 2-4 word Persian Title ──► Update ai_chat_sessions.title]
```

### Mutating Action Lifecycle (Human-in-the-Loop FR-018)
```text
[User prompt: "تسک پیگیری تماس با آقای رضایی فردا ساعت ۱۰ ثبت کن"]
         │
         ▼
[Tool create_activity] ──► Stages params (title, type, due_date, assigned_to_id)
         │
         ▼
[Assistant Response] ──► Returns widget="TASK_ACTION_CARD" with status="pending_confirmation"
         │
         ▼
[User reviews card in UI]
   ├── [User clicks "تایید و ثبت"] ──► POST /api/v1/ai/confirm-action ──► Commit to DB ──► Card status="confirmed"
   └── [User clicks "انصراف"] ──► Card status="cancelled" (0 DB writes)
```
