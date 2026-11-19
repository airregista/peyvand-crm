import asyncio
import logging
from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.activity import Activity, ActivityType
from app.models.customer import Company, Customer, CustomerTimeline
from app.models.deal import CurrencyCode, Deal, DealStatus, Pipeline, PipelineStage
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole

logger = logging.getLogger(__name__)


async def seed_data():
    if settings.ENVIRONMENT == "production":
        raise SystemExit("Refusing to seed demo users into a production database")
    logger.info("Seed: starting Peyvand CRM database seeding...")
    async with AsyncSessionLocal() as db:
        # 1. Seed Users — phones come from DEV_BYPASS_PHONES (same trio the dev
        # OTP bypass accepts); names/emails/roles stay keyed by phone.
        users_meta = {
            "09121234567": {
                "full_name": "مدیر ارشد پیوند",
                "email": "admin@peyvand-crm.ir",
                "role": UserRole.ADMIN,
            },
            "09129876543": {
                "full_name": "سارا احمدی (مدیر فروش)",
                "email": "s.ahmadi@peyvand-crm.ir",
                "role": UserRole.SALES_MANAGER,
            },
            "09121111111": {
                "full_name": "امیرحسین رضایی (کارشناس فروش)",
                "email": "a.rezaei@peyvand-crm.ir",
                "role": UserRole.SALES_AGENT,
            },
        }
        users_seed = [
            {
                "phone": phone,
                **users_meta[phone],
                "is_active": True,
            }
            for phone in settings.DEV_BYPASS_PHONES
        ]

        created_users = {}
        for u_data in users_seed:
            res = await db.execute(select(User).where(User.phone == u_data["phone"]))
            user = res.scalar_one_or_none()
            if not user:
                user = User(
                    phone=u_data["phone"],
                    full_name=u_data["full_name"],
                    email=u_data["email"],
                    role=u_data["role"],
                    is_active=u_data["is_active"],
                )
                db.add(user)
                await db.flush()
                logger.info("Seed: created User: %s (%s)", user.full_name, user.phone)
            created_users[u_data["role"]] = user

        admin = created_users[UserRole.ADMIN]
        manager = created_users[UserRole.SALES_MANAGER]
        agent = created_users[UserRole.SALES_AGENT]

        # 2. Seed Default Pipeline
        res_pipe = await db.execute(select(Pipeline).where(Pipeline.is_default == True))
        pipeline = res_pipe.scalar_one_or_none()
        if not pipeline:
            pipeline = Pipeline(title="پایپ‌لاین اصلی فروش سازمانی", is_default=True)
            db.add(pipeline)
            await db.flush()

            stages_data = [
                {"title": "تماس و کشف نیاز", "order_index": 0, "win": 10, "rotten": 7, "color": "blue"},
                {"title": "ارائه دموی محصول", "order_index": 1, "win": 30, "rotten": 5, "color": "purple"},
                {"title": "صدور پیش‌فاکتور", "order_index": 2, "win": 60, "rotten": 4, "color": "amber"},
                {"title": "مذاکره و عقد قرارداد", "order_index": 3, "win": 80, "rotten": 3, "color": "emerald"},
            ]
            created_stages = []
            for s in stages_data:
                stage = PipelineStage(
                    pipeline_id=pipeline.id,
                    title=s["title"],
                    order_index=s["order_index"],
                    win_probability=s["win"],
                    rotten_days=s["rotten"],
                    color_token=s["color"],
                )
                db.add(stage)
                created_stages.append(stage)
            await db.flush()
            logger.info("Seed: created default pipeline with 4 stages.")
        else:
            res_stages = await db.execute(select(PipelineStage).where(PipelineStage.pipeline_id == pipeline.id))
            created_stages = res_stages.scalars().all()

        # 3. Seed Company
        res_comp = await db.execute(select(Company).where(Company.name == "گروه فناوری اطلاعات نوین"))
        company = res_comp.scalar_one_or_none()
        if not company:
            company = Company(
                name="گروه فناوری اطلاعات نوین",
                industry="فناوری و نرم‌افزار",
                phone="02188889999",
                website="https://novin-tech.ir",
                owner_id=admin.id,
            )
            db.add(company)
            await db.flush()
            logger.info("Seed: created Company: %s", company.name)

        # 4. Seed Customers
        res_cust = await db.execute(select(Customer).where(Customer.phone == "09122222222"))
        customer1 = res_cust.scalar_one_or_none()
        if not customer1:
            customer1 = Customer(
                name="امیررضا کریمی",
                phone="09122222222",
                email="a.karimi@novin-tech.ir",
                role_title="مدیر فنی",
                company_id=company.id,
                source="نمایشگاه الکامپ",
                owner_id=agent.id,
                tags=["VIP", "فناوری"],
            )
            db.add(customer1)
            await db.flush()

            # Timeline
            t = CustomerTimeline(
                customer_id=customer1.id,
                type="call",
                title="تماس هماهنگی جلسه حضوری",
                detail="با مهندس کریمی صحبت شد و جلسه برای روز دوشنبه تنظیم گردید.",
                author_id=agent.id,
            )
            db.add(t)
            logger.info("Seed: created Customer: %s", customer1.name)

        # 5. Seed Deals
        if created_stages and customer1:
            res_deal = await db.execute(select(Deal).where(Deal.title == "قرارداد استقرار ERP سازمانی"))
            deal = res_deal.scalar_one_or_none()
            if not deal:
                deal = Deal(
                    title="قرارداد استقرار ERP سازمانی",
                    pipeline_id=pipeline.id,
                    stage_id=created_stages[2].id,  # پیش‌فاکتور
                    customer_id=customer1.id,
                    owner_id=agent.id,
                    value=185000000,
                    currency=CurrencyCode.TOMAN,
                    status=DealStatus.OPEN,
                    last_activity_at=datetime.now(timezone.utc),
                )
                db.add(deal)
                logger.info("Seed: created Deal: %s (185,000,000 تومان)", deal.title)

        # 6. Seed Leads
        leads_seed = [
            {
                "name": "نگار شمس‌الدینی",
                "phone": "09123333333",
                "email": "n.shams@sepehr-co.ir",
                "company": "بازرگانی سپهر تابان",
                "source": "اینستاگرام",
                "priority": LeadPriority.URGENT,
            },
            {
                "name": "محمدرضا سلطانی",
                "phone": "09124444444",
                "email": "soltani@tehran-petro.com",
                "company": "پتروشیمی تهران",
                "source": "وب‌سایت",
                "priority": LeadPriority.HIGH,
            },
        ]
        for l in leads_seed:
            res_l = await db.execute(select(Lead).where(Lead.phone == l["phone"]))
            if not res_l.scalar_one_or_none():
                lead = Lead(
                    full_name=l["name"],
                    phone=l["phone"],
                    email=l["email"],
                    company_name=l["company"],
                    source=l["source"],
                    priority=l["priority"],
                    status=LeadStatus.NEW,
                    assigned_to_id=agent.id,
                )
                db.add(lead)
                logger.info("Seed: created Lead: %s", lead.full_name)

        # 7. Seed Activities
        res_act = await db.execute(
            select(Activity).where(Activity.title == "جلسه ارائه پروپوزال فنی به هیئت مدیره")
        )
        if customer1 and not res_act.scalars().first():
            act = Activity(
                title="جلسه ارائه پروپوزال فنی به هیئت مدیره",
                type=ActivityType.MEETING,
                due_date=datetime.now(timezone.utc) + timedelta(hours=26),
                is_done=False,
                assigned_to_id=agent.id,
                customer_id=customer1.id,
            )
            db.add(act)

        await db.commit()
        logger.info("Seed: successfully completed database seeding for Peyvand CRM!")


if __name__ == "__main__":
    asyncio.run(seed_data())
