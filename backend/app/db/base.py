from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text
from app.core.config import settings


class Base(DeclarativeBase):
    pass


engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    future=True,
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Ensure new columns exist on already-initialized databases
        dialect = conn.dialect.name
        if dialect == "postgresql":
            await conn.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS analysis_data JSON"))
            await conn.execute(text("ALTER TABLE clarifications ADD COLUMN IF NOT EXISTS context TEXT"))
            await conn.execute(text("ALTER TABLE clarifications ADD COLUMN IF NOT EXISTS ai_suggested_answer TEXT"))
            # Columns added for client portal / question provenance / section statuses
            await conn.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS share_token VARCHAR(100)"))
            await conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_projects_share_token ON projects (share_token)"))
            await conn.execute(text("ALTER TABLE clarifications ADD COLUMN IF NOT EXISTS source VARCHAR(20) DEFAULT 'ai'"))
            await conn.execute(text("ALTER TABLE briefs ADD COLUMN IF NOT EXISTS section_statuses JSON"))
        elif dialect == "sqlite":
            for table, col, col_type in [
                ("projects", "analysis_data", "JSON"),
                ("clarifications", "context", "TEXT"),
                ("clarifications", "ai_suggested_answer", "TEXT"),
                ("projects", "share_token", "VARCHAR(100)"),
                ("clarifications", "source", "VARCHAR(20) DEFAULT 'ai'"),
                ("briefs", "section_statuses", "JSON"),
            ]:
                res = await conn.execute(text(f"PRAGMA table_info({table})"))
                existing = {row[1] for row in res.fetchall()}
                if col not in existing:
                    await conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {col_type}"))
            await conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_projects_share_token ON projects (share_token)"))
