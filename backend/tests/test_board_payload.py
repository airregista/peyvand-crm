"""Board payload contract (plan 018 Step 1 / FR-023): the board serves slim
deals — customer reduced to a brief (name only), no interaction timelines.
"""
import uuid as uuid_mod
from datetime import datetime, timedelta, timezone

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_board_deals_have_brief_customer_no_interactions(
    client, db_session_commit, seeded_users, cleanup
):
    from sqlalchemy import select

    from app.models.customer import Customer
    from app.models.deal import Deal, PipelineStage
    from app.services.deal_service import DealService

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری برد " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.flush()

    stage_id = (
        await db_session_commit.execute(
            select(PipelineStage.id)
            .order_by(PipelineStage.order_index)
            .limit(1)
        )
    ).scalar_one()
    pipeline_id = (
        await db_session_commit.execute(
            select(PipelineStage.pipeline_id).where(PipelineStage.id == stage_id)
        )
    ).scalar_one()

    deal = Deal(
        title="معامله برد " + suffix,
        customer_id=cust.id,
        owner_id=seeded_users["agent1"].id,
        pipeline_id=pipeline_id,
        stage_id=stage_id,
        value=5000.0,
        status="open",
        last_activity_at=datetime.now(timezone.utc) - timedelta(days=30),
    )
    db_session_commit.add(deal)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    await db_session_commit.refresh(deal)
    cleanup(cust, deal)

    board = await DealService(db_session_commit).get_pipeline_board(
        pipeline_id=None, current_user=seeded_users["manager"]
    )

    stage_deals = [d for s in board.stages for d in s.deals if d.title == deal.title]
    assert len(stage_deals) == 1
    bd = stage_deals[0]
    # brief customer: name survives, timeline graph gone
    assert bd.customer is not None
    assert bd.customer.name == cust.name
    assert "interactions" not in bd.customer.model_fields
    assert "interactions" not in bd.model_fields
    # serialized payload never contains a timeline entry
    payload = bd.model_dump_json()
    assert "detail" not in payload and "interactions" not in payload
    # 30-day-old activity on an open deal → rotten flag still computed
    assert bd.is_rotten is True
