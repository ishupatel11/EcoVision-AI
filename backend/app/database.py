from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.config import settings
from loguru import logger
from datetime import datetime, timedelta


def _prepare_database_url(raw_url: str) -> tuple[str, dict]:
    """Normalize PostgreSQL/SQLite URLs for SQLAlchemy async drivers and cloud SSL (Neon/Supabase)."""
    url = (raw_url or "").strip()
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://") and "+asyncpg" not in url:
        url = "postgresql+asyncpg://" + url[len("postgresql://"):]

    if url.startswith("sqlite"):
        return url, {"check_same_thread": False}

    parsed = urlparse(url)
    query_items = dict(parse_qsl(parsed.query, keep_blank_values=True))
    sslmode = query_items.pop("sslmode", "").lower()
    query_items.pop("channel_binding", None)

    clean_query = urlencode(query_items)
    clean_url = urlunparse(parsed._replace(query=clean_query))

    connect_args: dict = {}
    if sslmode in ("require", "verify-ca", "verify-full") or "neon.tech" in clean_url or "supabase.co" in clean_url:
        connect_args["ssl"] = "require"
    return clean_url, connect_args


DATABASE_URL_RESOLVED, _db_connect_args = _prepare_database_url(settings.DATABASE_URL)
is_sqlite = DATABASE_URL_RESOLVED.startswith("sqlite")

engine_kwargs: dict = {"echo": False}
if is_sqlite:
    engine_kwargs["connect_args"] = _db_connect_args
else:
    engine_kwargs["pool_size"] = settings.DATABASE_POOL_SIZE
    engine_kwargs["max_overflow"] = settings.DATABASE_MAX_OVERFLOW
    engine_kwargs["pool_pre_ping"] = True
    if _db_connect_args:
        engine_kwargs["connect_args"] = _db_connect_args

engine = create_async_engine(
    DATABASE_URL_RESOLVED,
    **engine_kwargs
)

if is_sqlite:
    from sqlalchemy import event
    @event.listens_for(engine.sync_engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA cache_size=-64000")
        cursor.execute("PRAGMA temp_store=MEMORY")
        cursor.close()

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db():
    from app.models import user, detection, analytics, favorite, notification, badge, requirement  # noqa: F401
    from app.models.user import User, UserRole
    from app.models.analytics import RecyclingCenter
    from app.models.requirement import CompanyRequirement, RequirementStatus
    from app.utils.auth import get_password_hash
    from sqlalchemy import select

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

        def _auto_migrate_columns(sync_conn):
            from sqlalchemy import inspect, text
            inspector = inspect(sync_conn)
            existing_tables = inspector.get_table_names()

            migrations = [
                ("waste_pickup_requests", "accepted_at", "TIMESTAMP"),
                ("waste_pickup_requests", "scheduled_at", "TIMESTAMP"),
                ("waste_pickup_requests", "on_the_way_at", "TIMESTAMP"),
                ("waste_pickup_requests", "collected_at", "TIMESTAMP"),
                ("waste_pickup_requests", "completed_at", "TIMESTAMP"),
                ("waste_pickup_requests", "cluster_id", "CHAR(36)"),
                ("users", "address", "TEXT"),
                ("company_requirements", "quantity_required_ton", "FLOAT"),
                ("company_requirements", "quantity_fulfilled_ton", "FLOAT"),
                ("company_requirements", "price_per_ton", "FLOAT"),
                ("waste_pickup_requests", "estimated_weight_ton", "FLOAT"),
                ("waste_pickup_requests", "price_per_ton", "FLOAT"),
                ("waste_pickup_requests", "counter_price_per_ton", "FLOAT"),
                ("waste_pickup_requests", "counter_weight_ton", "FLOAT"),
                ("waste_pickup_requests", "rating", "FLOAT"),
                ("waste_pickup_requests", "review_text", "TEXT"),
                ("waste_pickup_requests", "reviewed_at", "TIMESTAMP"),
                ("company_requirements", "is_featured", "BOOLEAN"),
                ("daily_stats", "carbon_saved_ton", "FLOAT"),
            ]
            for table_name, col_name, col_type in migrations:
                if table_name in existing_tables:
                    cols = [c["name"] for c in inspector.get_columns(table_name)]
                    if col_name not in cols:
                        sync_conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}"))
                        logger.info(f"Auto-migrated missing column: {table_name}.{col_name}")

        await conn.run_sync(_auto_migrate_columns)
    logger.info("Database schema created & migrated successfully")

    async with AsyncSessionLocal() as session:
        # Seed default admin user
        admin_res = await session.execute(select(User).where(User.username == "admin"))
        if not admin_res.scalar_one_or_none():
            admin_user = User(
                email="admin@ecovision.ai",
                username="admin",
                full_name="EcoVision Admin",
                phone="+91 98765 43210",
                hashed_password=get_password_hash("Admin@123!"),
                role=UserRole.admin,
                is_active=True,
                is_verified=True,
                city="Ahmedabad",
                state="Gujarat",
                country="India",
            )
            session.add(admin_user)
            logger.info("Default admin user created (admin / Admin@123!)")

        # Seed default demo citizen user (1-click citizen sign-in)
        citizen_res = await session.execute(select(User).where(User.email == "citizen@ecovision.ai"))
        if not citizen_res.scalar_one_or_none():
            citizen_user = User(
                email="citizen@ecovision.ai",
                username="demo_citizen",
                full_name="Aarav Patel",
                phone="+91 98765 00001",
                hashed_password=get_password_hash("Citizen@123!"),
                role=UserRole.user,
                is_active=True,
                is_verified=True,
                city="Ahmedabad",
                state="Gujarat",
                country="India",
            )
            session.add(citizen_user)
            logger.info("Default citizen demo user created (citizen@ecovision.ai / Citizen@123!)")

        # Seed recycling centers in Gujarat
        center_res = await session.execute(select(RecyclingCenter))
        if not center_res.scalars().first():
            seed_centers = [
                {"name": "Ahmedabad Sabarmati Clean Center", "address": "Near Income Tax Circle, Ashram Road, Ahmedabad", "latitude": 23.0396, "longitude": 72.5660, "city": "Ahmedabad", "state": "Gujarat", "country": "India", "pincode": "380009", "accepted_categories": ["plastic_bottle","paper","cardboard","glass","metal","can"], "center_type": "recycling", "phone": "+91-79-2658-0000", "opening_hours": {"monday":"9am-6pm","tuesday":"9am-6pm","wednesday":"9am-6pm","thursday":"9am-6pm","friday":"9am-6pm","saturday":"9am-2pm"}, "rating": 4.8, "is_verified": True, "is_active": True},
                {"name": "Surat Textile Waste Hub", "address": "Ring Road, Surat", "latitude": 21.1702, "longitude": 72.8311, "city": "Surat", "state": "Gujarat", "country": "India", "pincode": "395002", "accepted_categories": ["clothes","textiles","plastic_bottle"], "center_type": "recycling", "phone": "+91-261-2400-000", "opening_hours": {"monday":"9am-7pm","tuesday":"9am-7pm","wednesday":"9am-7pm","thursday":"9am-7pm","friday":"9am-7pm"}, "rating": 4.9, "is_verified": True, "is_active": True},
                {"name": "Baroda E-Waste Solutions", "address": "GIDC Makarpura, Vadodara", "latitude": 22.2562, "longitude": 73.1956, "city": "Vadodara", "state": "Gujarat", "country": "India", "pincode": "390010", "accepted_categories": ["e_waste","battery","electronic_component"], "center_type": "e-waste", "phone": "+91-265-2630-000", "opening_hours": {"monday":"10am-5pm","tuesday":"10am-5pm","wednesday":"10am-5pm","thursday":"10am-5pm","friday":"10am-5pm"}, "rating": 4.7, "is_verified": True, "is_active": True},
                {"name": "Rajkot Metal & Scrap Yard", "address": "Aji GIDC Industrial Area, Rajkot", "latitude": 22.2785, "longitude": 70.8120, "city": "Rajkot", "state": "Gujarat", "country": "India", "pincode": "360003", "accepted_categories": ["metal","can","steel","aluminium"], "center_type": "scrap", "phone": "+91-281-2380-000", "opening_hours": {"monday":"8am-7pm","tuesday":"8am-7pm","wednesday":"8am-7pm","thursday":"8am-7pm","friday":"8am-7pm"}, "rating": 4.6, "is_verified": True, "is_active": True},
                {"name": "Gandhinagar Organic Compost Hub", "address": "Sector 28 GIDC, Gandhinagar", "latitude": 23.2384, "longitude": 72.6500, "city": "Gandhinagar", "state": "Gujarat", "country": "India", "pincode": "382028", "accepted_categories": ["organic_waste","food_waste","wood"], "center_type": "government", "phone": "+91-79-2322-0000", "opening_hours": {"monday":"8am-6pm","tuesday":"8am-6pm","wednesday":"8am-6pm","thursday":"8am-6pm","friday":"8am-6pm"}, "rating": 4.5, "is_verified": True, "is_active": True},
            ]
            for c_data in seed_centers:
                session.add(RecyclingCenter(**c_data))
            logger.info(f"Seeded {len(seed_centers)} Gujarat recycling centers")

        # Seed 35 real recycling companies
        from app.seeders.real_companies import seed_real_recycling_companies
        await seed_real_recycling_companies(session)

        await session.commit()

