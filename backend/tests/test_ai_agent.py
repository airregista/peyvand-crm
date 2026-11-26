"""
AI Agent & Autonomous LangGraph ReAct Tests
Feature 018: Zero keyword routing, dynamic tool dispatching, and Generative UI delivery.
Hermetic tests without real external API keys or live network calls.
"""
import uuid as uuid_mod
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch, MagicMock
import pytest
from langchain_core.messages import AIMessage, ToolMessage

from app.ai.agent import CrmAiAgent
from app.ai.tools.activities import list_my_activities, stage_create_activity, stage_complete_activity
from app.models.activity import Activity, ActivityType
from app.models.user import User, UserRole


def _create_test_user(role: UserRole = UserRole.SALES_AGENT) -> User:
    u = User(
        full_name="کاربر تستی پیوند",
        phone="09120000001",
        role=role,
        is_active=True,
    )
    u.id = uuid_mod.uuid4()
    return u


def _create_mock_db():
    db = AsyncMock()
    # Mock execute result
    res = MagicMock()
    res.scalars.return_value.all.return_value = []
    res.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=res)
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    return db


@pytest.mark.asyncio
async def test_contract_shape_fallback():
    """Verify that process_message always returns expected dictionary keys."""
    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    agent = CrmAiAgent(db, user)

    with patch("app.ai.graph._resolve_provider", return_value=None):
        out = await agent.process_message("سلام")

    assert "text" in out
    assert "widget" in out
    assert "data" in out
    assert "reasoning" in out


@pytest.mark.asyncio
async def test_task_query_executes_read_and_inserts_zero_records():
    """
    T012 / SC-002: Asserting prompt 'تسک های این ماه من رو نشون بده'
    executes pure read query, inserts 0 records, and yields TASK_LIST_CARD.
    """
    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    # Mock existing activity
    mock_act = Activity(
        title="جلسه هفتگی با مشتری",
        type=ActivityType.MEETING,
        assigned_to_id=user.id,
        is_done=False,
    )
    mock_act.id = uuid_mod.uuid4()
    mock_act.due_date = None

    res = MagicMock()
    res.scalars.return_value.all.return_value = [mock_act]
    db.execute = AsyncMock(return_value=res)

    # 1. Test direct tool execution
    result = await list_my_activities(timeframe="this_month", db=db, current_user=user)
    assert result["total_count"] == 1
    assert result["activities"][0]["title"] == "جلسه هفتگی با مشتری"
    assert db.add.call_count == 0  # 0 records inserted!

    # 2. Test through agent process_message with simulated LLM tool calling
    agent = CrmAiAgent(db, user)
    tool_call = {
        "name": "list_my_activities",
        "args": {"timeframe": "this_month"},
        "id": "call_task_123",
    }
    ai_msg_with_call = AIMessage(content="", tool_calls=[tool_call])
    ai_msg_final = AIMessage(content="فهرست وظایف شما برای این ماه در کارت زیر آماده است:")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[ai_msg_with_call, ai_msg_final])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("تسک های این ماه من رو نشون بده")

    assert out["widget"] == "TASK_LIST_CARD"
    assert out["data"] is not None
    assert out["data"]["total_count"] == 1
    assert db.add.call_count == 0  # Zero DB inserts confirmed!


@pytest.mark.asyncio
async def test_stage_create_activity_does_not_commit():
    """
    FR-018: Verifies that staging a task creation returns TASK_ACTION_CARD
    with status='pending_confirmation' without writing to the database.
    """
    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    result = await stage_create_activity(
        title="پیگیری پرداخت فاکتور",
        type="CALL",
        db=db,
        current_user=user,
    )

    assert result["action_type"] == "CREATE_ACTIVITY"
    assert result["title"] == "پیگیری پرداخت فاکتور"
    assert result["type"] == "CALL"
    assert result["status"] == "pending_confirmation"
    assert result["staged_params"]["title"] == "پیگیری پرداخت فاکتور"
    assert db.add.call_count == 0  # Zero DB inserts!


@pytest.mark.asyncio
async def test_stage_complete_activity_checks_existence():
    """Verifies that staging task completion validates existence and permissions."""
    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    # Activity not found
    res = MagicMock()
    res.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(return_value=res)

    result = await stage_complete_activity(
        activity_id=str(uuid_mod.uuid4()),
        db=db,
        current_user=user,
    )
    assert "error" in result

    # Activity found and owned
    mock_act = Activity(
        title="ارسال پیش‌فاکتور",
        type=ActivityType.TASK,
        assigned_to_id=user.id,
    )
    mock_act.id = uuid_mod.uuid4()
    mock_act.due_date = None
    res.scalar_one_or_none.return_value = mock_act

    result_ok = await stage_complete_activity(
        activity_id=str(mock_act.id),
        db=db,
        current_user=user,
    )
    assert result_ok["action_type"] == "COMPLETE_ACTIVITY"
    assert result_ok["status"] == "pending_confirmation"
    assert db.commit.call_count == 0  # Zero commit until confirmed!


@pytest.mark.asyncio
async def test_sales_agent_querying_manager_kpis_returns_access_restricted():
    """
    T018 / US2 / SC-003: Sales agent requesting company financial totals receives ACCESS_RESTRICTED_CARD
    with won_revenue=None, protecting financial confidentiality.
    """
    from app.ai.tools.kpis import get_manager_kpis

    db = _create_mock_db()
    agent_user = _create_test_user(UserRole.SALES_AGENT)

    # 1. Direct tool guard check
    res_direct = await get_manager_kpis(db=db, current_user=agent_user)
    assert "error" in res_direct
    assert res_direct.get("won_revenue") is None
    assert res_direct.get("required_role") == "sales_manager"

    # 2. Agent ReAct loop permission denial check
    agent = CrmAiAgent(db, agent_user)
    tool_call = {
        "name": "get_manager_kpis",
        "args": {},
        "id": "call_sec_01",
    }
    ai_msg_call = AIMessage(content="", tool_calls=[tool_call])
    ai_msg_final = AIMessage(content="شما دسترسی لازم برای مشاهده شاخص‌های مالی کل شرکت را ندارید.")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[ai_msg_call, ai_msg_final])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("مجموع درآمد فروش شرکت چقدر است؟")

    assert out["widget"] == "ACCESS_RESTRICTED_CARD"
    assert out["data"] is not None
    assert out["data"]["current_role"] == "sales_agent"


@pytest.mark.asyncio
async def test_sales_manager_receives_financial_metrics():
    """
    T018 / US2: Sales manager receives PIPELINE_METRIC with won_revenue and pipeline value.
    """
    from app.ai.tools.kpis import get_manager_kpis

    db = _create_mock_db()
    manager_user = _create_test_user(UserRole.SALES_MANAGER)

    res_mock = MagicMock()
    # Provide values for direct execution (3 calls) and agent execution (3 calls)
    res_mock.scalar.side_effect = [50000000.0, 120000000.0, 15, 50000000.0, 120000000.0, 15]
    db.execute = AsyncMock(return_value=res_mock)

    # 1. Direct tool execution
    res_direct = await get_manager_kpis(db=db, current_user=manager_user)
    assert res_direct["won_revenue"] == 50000000.0
    assert res_direct["pipeline_value"] == 120000000.0
    assert res_direct["active_deals_count"] == 15

    # 2. Agent ReAct loop execution
    agent = CrmAiAgent(db, manager_user)
    tool_call = {
        "name": "get_manager_kpis",
        "args": {},
        "id": "call_mgr_01",
    }
    ai_msg_call = AIMessage(content="", tool_calls=[tool_call])
    ai_msg_final = AIMessage(content="گزارش شاخص‌های مالی شرکت آماده است:")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[ai_msg_call, ai_msg_final])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("مجموع درآمد فروش شرکت چقدر است؟")

    assert out["widget"] == "PIPELINE_METRIC"
    assert out["data"]["won_revenue"] == 50000000.0


@pytest.mark.asyncio
async def test_react_multistep_loop_traverses_reasoning_and_respects_10_turn_ceiling():
    """
    T023 / US3 / FR-001: Verifies multi-step ReAct loop traverses multiple tool-calling steps,
    captures reasoning_trace, and terminates cleanly under the 10-iteration ceiling.
    """
    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    agent = CrmAiAgent(db, user)

    # 1. Multi-step ReAct: Call 1 -> list activities, Call 2 -> stage create activity, Final -> synthesis
    call_1 = {"name": "list_my_activities", "args": {"timeframe": "today"}, "id": "call_react_1"}
    call_2 = {"name": "stage_create_activity", "args": {"title": "پیگیری قرارداد"}, "id": "call_react_2"}

    msg_1 = AIMessage(content="", tool_calls=[call_1])
    msg_2 = AIMessage(content="", tool_calls=[call_2])
    msg_final = AIMessage(content="برنامه امروز بررسی و تسک پیگیری جدید آماده تأیید شد.")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[msg_1, msg_2, msg_final])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("برنامه امروز من چیه و یک پیگیری ثبت کن")

    assert out["widget"] == "TASK_ACTION_CARD"
    assert out["reasoning_trace"] is not None
    assert "list_my_activities" in out["reasoning_trace"]
    assert "stage_create_activity" in out["reasoning_trace"]

    # 2. Verify 10-turn ceiling enforcement
    from app.ai.graph import should_continue
    capped_state = {"iteration_count": 10, "messages": [msg_1]}
    assert should_continue(capped_state) == "end"  # Hard cap enforced!


@pytest.mark.asyncio
async def test_session_crud_and_message_persistence():
    """
    T027 / US4: Test session lifecycle (create, fetch messages, rename, delete)
    and sliding window message retrieval in AiChatService.
    """
    from app.services.ai_chat_service import AiChatService
    from app.models.ai_chat import AiChatSession, AiChatMessage

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    service = AiChatService(db)

    # 1. Create or get session
    session = await service.get_or_create_session(
        user_id=user.id,
        session_id=None,
        default_title="بررسی قرارداد جدید",
    )
    assert session.title == "بررسی قرارداد جدید"
    assert session.user_id == user.id
    assert db.add.called
    assert db.commit.called

    # 2. Append message
    msg = await service.append_message(
        session_id=session.id,
        role="assistant",
        content="پاسخ دستیار با ویجت",
        widget_type="TASK_LIST_CARD",
        widget_payload={"activities": [], "total_count": 0},
        reasoning_trace="گام‌های استدلال",
    )
    assert msg.role == "assistant"
    assert msg.widget_type == "TASK_LIST_CARD"

    # 3. Update title
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = session
    db.execute = AsyncMock(return_value=res_mock)

    updated = await service.update_session_title(
        user_id=user.id,
        session_id=session.id,
        title="عنوان به‌روزرسانی شده",
    )
    assert updated.title == "عنوان به‌روزرسانی شده"

    # 4. Delete session
    await service.delete_session(user_id=user.id, session_id=session.id)
    assert db.delete.called


@pytest.mark.asyncio
async def test_multidomain_tools_leads_deals_customers():
    """
    T036 / US5: Integration test across Leads, Deals, and Customer dossiers.
    Asserts appropriate Generative UI widget delivery for each domain.
    """
    from app.models.lead import Lead, LeadStatus, LeadPriority
    from app.models.deal import Deal, DealStatus
    from app.models.customer import Customer

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    agent = CrmAiAgent(db, user)

    # 1. Lead search -> LEAD_CARD
    mock_lead = Lead(
        full_name="شرکت نوین تک",
        phone="09121112233",
        company_name="نوین",
        priority=LeadPriority.HIGH,
        status=LeadStatus.NEW,
        assigned_to_id=user.id,
    )
    mock_lead.id = uuid_mod.uuid4()
    mock_lead.source = "وبسایت"

    res_leads = MagicMock()
    res_leads.scalars.return_value.all.return_value = [mock_lead]

    # 2. Deals pipeline -> DEAL_PIPELINE_CARD
    mock_deal = Deal(
        title="قرارداد سرور نوین",
        value=85000000.0,
        status=DealStatus.OPEN,
        owner_id=user.id,
    )
    mock_deal.id = uuid_mod.uuid4()

    res_deals = MagicMock()
    res_deals.scalars.return_value.all.return_value = [mock_deal]
    res_deals.scalars.return_value.first.return_value = None

    # 3. Customer dossier -> CUSTOMER_SUMMARY_CARD
    mock_cust = Customer(
        name="آقای رضایی",
        phone="09123334455",
        owner_id=user.id,
    )
    mock_cust.id = uuid_mod.uuid4()
    mock_cust.email = "rezaei@example.com"

    res_cust = MagicMock()
    res_cust.scalar_one_or_none.return_value = mock_cust
    res_cust.scalars.return_value.all.return_value = []

    # Test Lead Call
    call_lead = {"name": "search_leads", "args": {"query_str": "نوین"}, "id": "call_l1"}
    msg_l_call = AIMessage(content="", tool_calls=[call_lead])
    msg_l_final = AIMessage(content="سرنخ‌های یافت شده:")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[msg_l_call, msg_l_final])
    db.execute = AsyncMock(return_value=res_leads)

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out_lead = await agent.process_message("سرنخ‌های شرکت نوین را پیدا کن")

    assert out_lead["widget"] == "LEAD_CARD"
    assert len(out_lead["data"]["leads"]) == 1

    # Test Customer Dossier Call
    call_cust = {"name": "get_customer_dossier", "args": {"customer_id": str(mock_cust.id)}, "id": "call_c1"}
    msg_c_call = AIMessage(content="", tool_calls=[call_cust])
    msg_c_final = AIMessage(content="پرونده مشتری آقای رضایی:")

    mock_llm_instance.ainvoke = AsyncMock(side_effect=[msg_c_call, msg_c_final])
    db.execute = AsyncMock(return_value=res_cust)

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out_cust = await agent.process_message("پرونده مشتری آقای رضایی را نشان بده")

    assert out_cust["widget"] == "CUSTOMER_SUMMARY_CARD"
    assert out_cust["data"]["full_name"] == "آقای رضایی"


@pytest.mark.asyncio
async def test_confirm_action_create_and_complete_activity():
    """
    FR-018: Test confirming staged actions via confirm_action endpoint.
    Verifies DB commits, 409 Conflict for already done tasks, and 403 RBAC checks.
    """
    from fastapi import HTTPException
    from app.api.ai_agent import confirm_action
    from app.schemas.ai_chat import ConfirmActionRequest

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    # 1. CREATE_ACTIVITY
    req_create = ConfirmActionRequest(
        action_type="CREATE_ACTIVITY",
        params={"title": "تماس هماهنگی", "type": "call"},
    )
    res_create = await confirm_action(req_create, db=db, current_user=user)
    assert res_create.status == "success"
    assert res_create.action_type == "CREATE_ACTIVITY"
    assert db.add.called
    assert db.commit.called

    # 2. COMPLETE_ACTIVITY - Already done (409 Conflict)
    mock_act = Activity(
        title="انجام شده",
        type=ActivityType.TASK,
        assigned_to_id=user.id,
        is_done=True,
    )
    mock_act.id = uuid_mod.uuid4()

    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_act
    db.execute = AsyncMock(return_value=res_mock)

    req_complete = ConfirmActionRequest(
        action_type="COMPLETE_ACTIVITY",
        params={"activity_id": str(mock_act.id)},
    )
    with pytest.raises(HTTPException) as exc_info:
        await confirm_action(req_complete, db=db, current_user=user)
    assert exc_info.value.status_code == 409


@pytest.mark.asyncio
async def test_deal_search_and_stage_update_by_title():
    """
    Phase 11 (T059): Test searching deals and staging a deal stage update by natural language title.
    Verifies that stage_deal_update resolves fuzzy deal titles and returns TASK_ACTION_CARD.
    """
    from app.models.deal import Deal, DealStatus, PipelineStage
    from app.ai.tools.deals import search_deals, stage_deal_update

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    mock_stage = PipelineStage(title="قرارداد")
    mock_stage.id = uuid_mod.uuid4()
    mock_stage.pipeline_id = uuid_mod.uuid4()
    mock_stage.order_index = 4

    mock_deal = Deal(
        title="قرارداد RB13 آریا",
        value=260000000,
        owner_id=user.id,
        customer_id=uuid_mod.uuid4(),
        stage_id=uuid_mod.uuid4(),
        pipeline_id=mock_stage.pipeline_id,
        status=DealStatus.OPEN,
    )
    mock_deal.id = uuid_mod.uuid4()

    # 1. Test search_deals tool
    res_search = MagicMock()
    res_search.scalars.return_value.all.return_value = [mock_deal]
    db.execute = AsyncMock(return_value=res_search)

    search_res = await search_deals(query="آریا", db=db, current_user=user)
    assert search_res["count"] == 1
    assert search_res["deals"][0]["title"] == "قرارداد RB13 آریا"
    assert search_res["total_stage_value"] == 260000000

    # 2. Test stage_deal_update with fuzzy title and stage name
    res_deal = MagicMock()
    res_deal.scalars.return_value.first.return_value = mock_deal
    res_deal.scalar_one_or_none.return_value = mock_deal

    res_stages = MagicMock()
    res_stages.scalars.return_value.all.return_value = [mock_stage]

    db.execute = AsyncMock(side_effect=[res_deal, res_stages])

    staged = await stage_deal_update(
        deal_title="معامله RB13 آریا",
        new_stage_name="برنده",
        db=db,
        current_user=user,
    )
    assert staged["action_type"] == "UPDATE_DEAL_STAGE"
    assert "قرارداد RB13 آریا" in staged["title"]
    assert staged["staged_params"]["deal_id"] == str(mock_deal.id)
    assert staged["staged_params"]["new_stage_id"] == str(mock_stage.id)

    # 3. Test Agent process_message emits TASK_ACTION_CARD for stage_deal_update
    agent = CrmAiAgent(db, user)
    call_stage = {
        "name": "stage_deal_update",
        "args": {"deal_title": "معامله RB13 آریا", "new_stage_name": "برنده"},
        "id": "call_st1",
    }
    msg_call = AIMessage(content="", tool_calls=[call_stage])
    msg_final = AIMessage(content="پیش‌نویس انتقال معامله آماده است:")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[msg_call, msg_final])

    db.execute = AsyncMock(side_effect=[res_deal, res_stages])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("معامله RB13 آریا را به مرحله برنده ببر")

    assert out["widget"] == "TASK_ACTION_CARD"
    assert out["data"]["action_type"] == "UPDATE_DEAL_STAGE"


@pytest.mark.asyncio
async def test_confirm_action_update_deal_stage():
    """Test confirming UPDATE_DEAL_STAGE delegates to DealService and updates deal."""
    from datetime import datetime, timezone
    from app.api.ai_agent import confirm_action
    from app.models.deal import Deal, DealStatus, PipelineStage
    from app.schemas.ai_chat import ConfirmActionRequest

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    target_stage_id = uuid_mod.uuid4()
    pipeline_id = uuid_mod.uuid4()
    mock_stage = PipelineStage(
        id=target_stage_id,
        pipeline_id=pipeline_id,
        title="مرحله تست",
        order_index=1,
        win_probability=50,
        rotten_days=14,
        color_token="blue",
    )

    mock_deal = Deal(
        title="معامله پتروشیمی",
        owner_id=user.id,
        customer_id=uuid_mod.uuid4(),
        status=DealStatus.OPEN,
        pipeline_id=pipeline_id,
        value=1000.0,
        currency="TOMAN",
        expected_close_date=None,
        custom_fields={},
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
        deleted_at=None,
        last_activity_at=datetime.now(timezone.utc),
        lost_reason_category=None,
        lost_reason_notes=None,
    )
    mock_deal.id = uuid_mod.uuid4()
    mock_deal.stage = mock_stage
    mock_deal.owner = user
    mock_deal.customer = None
    mock_deal.activities = []
    mock_deal.attachments = []

    res_deal = MagicMock()
    res_deal.scalar_one_or_none.return_value = mock_deal
    res_deal.scalar_one.return_value = mock_deal

    res_stages = MagicMock()
    res_stages.scalars.return_value.all.return_value = [mock_stage]

    db.execute = AsyncMock(side_effect=[res_deal, res_stages, res_deal])

    req = ConfirmActionRequest(
        action_type="UPDATE_DEAL_STAGE",
        params={
            "deal_id": str(mock_deal.id),
            "new_stage_id": str(target_stage_id),
            "status": "WON",
        },
    )
    with patch("app.services.reporting_service.invalidate_reporting_cache", new_callable=AsyncMock), \
         patch("app.services.automation_service.AutomationEngine.execute_event", new_callable=AsyncMock):
        res = await confirm_action(req, db=db, current_user=user)

    assert res.status == "success"
    assert res.action_type == "UPDATE_DEAL_STAGE"
    assert mock_deal.stage_id == target_stage_id
    assert mock_deal.status == DealStatus.WON
    assert db.commit.called


@pytest.mark.asyncio
async def test_stage_create_lead_does_not_commit():
    """
    T061: Verifies that staging a new lead returns TASK_ACTION_CARD with
    action_type='CREATE_LEAD' without writing to the database.
    """
    from app.ai.tools.leads import stage_create_lead

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    result = await stage_create_lead(
        full_name="علی محمدی",
        phone="09129998877",
        company_name="فولاد شرق",
        priority="HIGH",
        db=db,
        current_user=user,
    )

    assert result["action_type"] == "CREATE_LEAD"
    assert result["status"] == "pending_confirmation"
    assert result["staged_params"]["full_name"] == "علی محمدی"
    assert result["staged_params"]["priority"] == "HIGH"
    assert db.add.call_count == 0
    assert db.commit.call_count == 0


@pytest.mark.asyncio
async def test_confirm_action_create_lead():
    """
    T061: Verifies that confirming CREATE_LEAD creates and commits the lead record.
    """
    from datetime import datetime, timezone
    from app.api.ai_agent import confirm_action
    from app.models.lead import Lead, LeadPriority, LeadStatus
    from app.schemas.ai_chat import ConfirmActionRequest

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    now = datetime.now(timezone.utc)
    mock_lead = Lead(
        id=uuid_mod.uuid4(),
        full_name="علی محمدی",
        phone="09129998877",
        company_name="فولاد شرق",
        priority=LeadPriority.HIGH,
        status=LeadStatus.NEW,
        created_at=now,
        updated_at=now,
        source="دستیار هوش مصنوعی",
        assigned_to_id=user.id,
        assigned_to=user,
        custom_fields={},
    )
    res_none = MagicMock()
    res_none.scalar_one_or_none.return_value = None
    res_lead = MagicMock()
    res_lead.scalar_one.return_value = mock_lead
    db.execute = AsyncMock(side_effect=[res_none, res_none, res_lead])

    req = ConfirmActionRequest(
        action_type="CREATE_LEAD",
        params={
            "full_name": "علی محمدی",
            "phone": "09129998877",
            "company_name": "فولاد شرق",
            "priority": "high",
        },
    )

    with patch("app.services.reporting_service.invalidate_reporting_cache", new_callable=AsyncMock), \
         patch("app.services.reporting_service.publish_reporting_event", new_callable=AsyncMock), \
         patch("app.services.automation_service.AutomationEngine.execute_event", new_callable=AsyncMock):
        res = await confirm_action(req, db=db, current_user=user)
    assert res.status == "success"
    assert res.action_type == "CREATE_LEAD"
    assert "علی محمدی" in res.message
    assert db.add.called
    assert db.commit.called


@pytest.mark.asyncio
async def test_stage_lead_convert_preemptive_rls_guard():
    """
    T064: Verifies that stage_lead_convert preemptively blocks sales_agent
    from staging conversion of a lead assigned to another representative.
    """
    from app.ai.tools.leads import stage_lead_convert
    from app.models.lead import Lead, LeadStatus

    db = _create_mock_db()
    agent_user = _create_test_user(UserRole.SALES_AGENT)

    other_user_id = uuid_mod.uuid4()
    mock_lead = Lead(
        full_name="سرنخ همکار",
        phone="09125554433",
        assigned_to_id=other_user_id,
        status=LeadStatus.NEW,
    )
    mock_lead.id = uuid_mod.uuid4()

    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_lead
    db.execute = AsyncMock(return_value=res_mock)

    # 1. Blocked for sales_agent on another agent's lead
    res_blocked = await stage_lead_convert(
        lead_id=str(mock_lead.id),
        db=db,
        current_user=agent_user,
    )
    assert "error" in res_blocked
    assert "شما فقط مجاز به تبدیل سرنخ‌های اختصاص‌یافته به خودتان هستید" in res_blocked["error"]

    # 2. Allowed when lead is assigned to current agent
    mock_lead.assigned_to_id = agent_user.id
    res_allowed = await stage_lead_convert(
        lead_id=str(mock_lead.id),
        db=db,
        current_user=agent_user,
    )
    assert res_allowed["action_type"] == "CONVERT_LEAD"
    assert res_allowed["status"] == "pending_confirmation"


@pytest.mark.asyncio
async def test_rolling_summarization_on_long_session():
    """
    T062 / FR-019: Tests rolling summarization when message count exceeds 10 turns.
    Older messages are condensed and saved to session.summary.
    """
    from app.services.ai_chat_service import AiChatService
    from app.models.ai_chat import AiChatSession, AiChatMessage

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    service = AiChatService(db)

    session = AiChatSession(id=uuid_mod.uuid4(), user_id=user.id, title="گفتگوی طولانی")

    # Create 12 mock messages
    messages = []
    for i in range(12):
        role = "user" if i % 2 == 0 else "assistant"
        msg = AiChatMessage(
            id=uuid_mod.uuid4(),
            session_id=session.id,
            role=role,
            content=f"پیام تستی شماره {i+1} در رابطه با معامله و قرارداد",
        )
        messages.append(msg)

    res_msgs = MagicMock()
    res_msgs.scalars.return_value.all.return_value = messages

    res_session = MagicMock()
    res_session.scalar_one_or_none.return_value = session

    db.execute = AsyncMock(side_effect=[res_msgs, res_session])

    with patch("app.core.config.settings.GEMINI_API_KEY", None):
        summary = await service.update_rolling_summary(session.id, db=db)

    assert summary is not None
    assert "خلاصه سوابق" in summary
    assert session.summary == summary
    assert db.commit.called


@pytest.mark.asyncio
async def test_auto_generate_title_fallback_and_safety():
    """
    T065 / US4: Tests auto_generate_title gracefully extracts Persian title
    and persists without raising InterfaceError.
    """
    from app.services.ai_chat_service import AiChatService
    from app.models.ai_chat import AiChatSession

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    service = AiChatService(db)

    session = AiChatSession(id=uuid_mod.uuid4(), user_id=user.id, title="گفتگوی جدید")
    res_session = MagicMock()
    res_session.scalar_one_or_none.return_value = session
    db.execute = AsyncMock(return_value=res_session)

    with patch("app.core.config.settings.GEMINI_API_KEY", None):
        title = await service.auto_generate_title(session.id, "بررسی قرارداد سالانه شرکت پتروشیمی", db=db)

    assert title is not None
    assert len(title.split()) <= 4
    assert session.title == title


@pytest.mark.asyncio
async def test_auto_generate_title_uses_isolated_session_in_production():
    """
    T064 / FR-001: Without an explicit db, the production path persists through
    the isolated AsyncSessionLocal session (no test-double sniffing on self.db).
    """
    from app.services.ai_chat_service import AiChatService
    from app.models.ai_chat import AiChatSession

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)
    service = AiChatService(db)

    session = AiChatSession(id=uuid_mod.uuid4(), user_id=user.id, title="گفتگوی جدید")
    res_session = MagicMock()
    res_session.scalar_one_or_none.return_value = session

    isolated_db = _create_mock_db()
    isolated_db.execute = AsyncMock(return_value=res_session)

    ctx = MagicMock()
    ctx.__aenter__ = AsyncMock(return_value=isolated_db)
    ctx.__aexit__ = AsyncMock(return_value=False)
    session_factory = MagicMock(return_value=ctx)

    with patch("app.core.config.settings.GEMINI_API_KEY", None), \
         patch("app.core.database.AsyncSessionLocal", session_factory):
        title = await service.auto_generate_title(session.id, "بررسی قرارداد سالانه شرکت پتروشیمی")

    assert title is not None
    assert session.title == title
    assert session_factory.called
    assert isolated_db.commit.called
    assert not db.commit.called


@pytest.mark.asyncio
async def test_get_tool_audit_logs_rbac():
    """
    T066 / US2 / FR-017: Tests admin-only access to AI tool audit logs.
    Sales agents are denied access, while admins can inspect audit entries.
    """
    from app.ai.registry import crm_tool_registry, get_tool_audit_logs

    agent_user = _create_test_user(UserRole.SALES_AGENT)
    admin_user = _create_test_user(UserRole.ADMIN)

    # 1. Agent denied
    res_agent = await get_tool_audit_logs(current_user=agent_user)
    assert "error" in res_agent
    assert res_agent["required_role"] == "admin"

    # 2. Admin allowed
    crm_tool_registry.log_audit_event({
        "tool": "list_my_activities",
        "user_id": str(agent_user.id),
        "role": "sales_agent",
        "status": "success",
    })

    res_admin = await get_tool_audit_logs(current_user=admin_user)
    assert res_admin["status"] == "success"
    assert res_admin["total_count"] >= 1
    assert any(log["tool"] == "list_my_activities" for log in res_admin["logs"])


@pytest.mark.asyncio
async def test_confirm_action_update_deal_stage_rbac_forbidden():
    """T009 / FR-002: Sales agent cannot update deal owned by another representative."""
    from fastapi import HTTPException
    from app.api.ai_agent import confirm_action
    from app.models.deal import Deal, DealStatus
    from app.schemas.ai_chat import ConfirmActionRequest

    db = _create_mock_db()
    current_agent = _create_test_user(UserRole.SALES_AGENT)
    other_owner_id = uuid_mod.uuid4()

    mock_deal = Deal(
        title="معامله محرمانه",
        owner_id=other_owner_id,
        customer_id=uuid_mod.uuid4(),
        status=DealStatus.OPEN,
    )
    mock_deal.id = uuid_mod.uuid4()

    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_deal
    db.execute = AsyncMock(return_value=res_mock)

    req = ConfirmActionRequest(
        action_type="UPDATE_DEAL_STAGE",
        params={
            "deal_id": str(mock_deal.id),
            "new_stage_id": str(uuid_mod.uuid4()),
        },
    )

    with pytest.raises(HTTPException) as exc:
        await confirm_action(req, db=db, current_user=current_agent)

    assert exc.value.status_code == 403
    assert "شما مجوز تغییر مرحله این معامله را ندارید" in exc.value.detail


@pytest.mark.asyncio
async def test_get_pipeline_summary_scoping_to_pipeline_id():
    """T010 / FR-004: get_pipeline_summary scopes query to the specified pipeline_id."""
    from app.ai.tools.deals import get_pipeline_summary
    from app.models.deal import Pipeline, PipelineStage

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_MANAGER)

    target_pipeline_id = uuid_mod.uuid4()
    mock_pipeline = Pipeline(id=target_pipeline_id, title="پایپ‌لاین صادرات")
    mock_stage = PipelineStage(id=uuid_mod.uuid4(), pipeline_id=target_pipeline_id, title="مرحله ۱", order_index=1)
    mock_pipeline.stages = [mock_stage]

    res_pipeline = MagicMock()
    res_pipeline.scalars.return_value.first.return_value = mock_pipeline

    res_deals = MagicMock()
    res_deals.scalars.return_value.all.return_value = []

    db.execute = AsyncMock(side_effect=[res_pipeline, res_deals])

    res = await get_pipeline_summary(pipeline_id=target_pipeline_id, db=db, current_user=user)

    assert "available_stages" in res
    assert len(res["available_stages"]) == 1
    assert res["available_stages"][0]["title"] == "مرحله ۱"


def test_prompt_boundary_xml_tags_presence():
    """T011 / FR-005: Verifies that SYSTEM_PROMPT contains boundary tags."""
    from app.ai.graph import SYSTEM_PROMPT

    assert "<user_instruction>" in SYSTEM_PROMPT
    assert "<crm_context>" in SYSTEM_PROMPT


@pytest.mark.asyncio
async def test_stage_create_lead_with_landline():
    """T008 / FR-003: Staging a lead with valid landline phone succeeds."""
    from app.ai.tools.leads import stage_create_lead

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    res = await stage_create_lead(
        full_name="دفتر مرکزی تجارت",
        phone="02188776655",
        company_name="تجارت نوین",
        db=db,
        current_user=user,
    )

    assert res["action_type"] == "CREATE_LEAD"
    assert res["status"] == "pending_confirmation"
    assert res["staged_params"]["phone"] == "02188776655"


@pytest.mark.asyncio
async def test_stage_create_lead_rejects_duplicate_active_phone():
    """T008 / FR-003: Staging a lead with duplicate active phone returns informative error."""
    from app.ai.tools.leads import stage_create_lead
    from app.models.lead import Lead

    db = _create_mock_db()
    user = _create_test_user(UserRole.SALES_AGENT)

    existing_lead = Lead(
        full_name="سرنخ قبلی",
        phone="09121234567",
    )
    res_existing = MagicMock()
    res_existing.scalar_one_or_none.return_value = existing_lead
    db.execute = AsyncMock(return_value=res_existing)

    res = await stage_create_lead(
        full_name="سرنخ جدید",
        phone="09121234567",
        db=db,
        current_user=user,
    )

    assert "error" in res
    assert "در سیستم فعال است" in res["error"]


@pytest.mark.asyncio
async def test_sales_agent_binds_management_schemas_and_blocks_without_db_query():
    """
    T045 / T055 / FR-045: Management tool schemas (get_manager_kpis, get_unassigned_leads)
    are bound for LLM awareness across roles, while BOTH registry and action_node enforce
    RBAC before executing any DB queries and emit ACCESS_RESTRICTED_CARD.
    """
    from app.ai.registry import crm_tool_registry

    db = _create_mock_db()
    agent_user = _create_test_user(UserRole.SALES_AGENT)
    agent = CrmAiAgent(db, agent_user)

    # 1. Registry defense-in-depth: even with include_management_schemas=True, invoking
    #    restricted tools directly as sales_agent blocks without touching db.execute.
    bound_tools = crm_tool_registry.build_langchain_tools(
        role="sales_agent",
        db=db,
        current_user=agent_user,
        include_management_schemas=True,
    )
    bound_names = {t.name for t in bound_tools}
    assert "get_manager_kpis" in bound_names
    assert "get_unassigned_leads" in bound_names
    assert "get_tool_audit_logs" not in bound_names  # admin-only stays hidden

    tools_by_name = {t.name: t for t in bound_tools}
    res_kpi_direct = await tools_by_name["get_manager_kpis"].ainvoke({})
    assert res_kpi_direct["access_restricted"] is True
    assert db.execute.call_count == 0

    res_leads_direct = await tools_by_name["get_unassigned_leads"].ainvoke({})
    assert res_leads_direct["access_restricted"] is True
    assert db.execute.call_count == 0

    # 2. Full ReAct graph: sales_agent LLM calls get_unassigned_leads -> action_node blocks
    #    and emits ACCESS_RESTRICTED_CARD without running DB queries.
    tool_call = {"name": "get_unassigned_leads", "args": {"limit": 5}, "id": "call_unassigned_1"}
    ai_msg_call = AIMessage(content="", tool_calls=[tool_call])
    ai_msg_final = AIMessage(content="شما دسترسی مشاهده سرنخ‌های بدون مسئول را ندارید.")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[ai_msg_call, ai_msg_final])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("سرنخ‌های بدون مسئول را نشان بده")

    # Verify reason_node bound management schemas onto the LLM
    reason_bound_names = {t.name for t in mock_llm_instance.bind_tools.call_args[0][0]}
    assert "get_manager_kpis" in reason_bound_names
    assert "get_unassigned_leads" in reason_bound_names

    assert out["widget"] == "ACCESS_RESTRICTED_CARD"
    assert out["data"]["current_role"] == "sales_agent"
    assert out["data"]["required_role"] == "sales_manager"
    assert db.execute.call_count == 0


@pytest.mark.asyncio
async def test_admin_never_triggers_access_restricted_on_management_tools():
    """T055: Admin user is allowed all management tools and never receives ACCESS_RESTRICTED_CARD."""
    db = _create_mock_db()
    admin_user = _create_test_user(UserRole.ADMIN)
    agent = CrmAiAgent(db, admin_user)

    tool_call = {"name": "get_unassigned_leads", "args": {"limit": 5}, "id": "call_admin_1"}
    ai_msg_call = AIMessage(content="", tool_calls=[tool_call])
    ai_msg_final = AIMessage(content="فهرست سرنخ‌های بدون مسئول آماده است.")

    mock_llm_instance = MagicMock()
    mock_llm_instance.bind_tools = MagicMock(return_value=mock_llm_instance)
    mock_llm_instance.ainvoke = AsyncMock(side_effect=[ai_msg_call, ai_msg_final])

    with patch("app.ai.graph._resolve_provider", return_value=("gemini", "mock-key")), \
         patch("app.ai.graph._llm", return_value=mock_llm_instance):
        out = await agent.process_message("سرنخ‌های بدون مسئول را نشان بده")

    assert out["widget"] != "ACCESS_RESTRICTED_CARD"
    assert out["widget"] == "LEAD_CARD"
    assert db.execute.called









