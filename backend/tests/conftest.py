import os

# Tests must never make real OpenAI calls (the repo .env may contain a key).
# Set this before importing app modules so Settings picks it up.
os.environ["OPENAI_API_KEY"] = ""

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.pool import StaticPool
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from httpx import AsyncClient

from app.db.base import Base, get_db
from app.main import app
from app.core.rate_limit import limiter
from app.services.ai_analyzer import ai_analyzer


# The production models use PostgreSQL's UUID type. Teach SQLite how to render
# it so the same metadata can back the in-memory test database.
@compiles(PGUUID, "sqlite")
def _compile_pg_uuid_for_sqlite(element, compiler, **kw):  # pragma: no cover
    return "CHAR(32)"

# Auth tests deliberately exercise login/register repeatedly; keep the limiter
# out of the way so a test run never turns into a 429.
limiter.enabled = False
# Belt-and-braces: the analyzer singleton must never call OpenAI during tests.
ai_analyzer.client = None
ai_analyzer.api_key = None
ai_analyzer.force_fallback = True


@pytest_asyncio.fixture
async def test_engine():
    """A fresh in-memory SQLite database per test (full isolation)."""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    await engine.dispose()


@pytest_asyncio.fixture
async def test_db(test_engine):
    async_session = async_sessionmaker(
        test_engine, class_=AsyncSession, expire_on_commit=False
    )

    async with async_session() as session:
        yield session


@pytest.fixture
def override_get_db(test_db):
    async def _override_get_db():
        yield test_db

    app.dependency_overrides[get_db] = _override_get_db
    yield
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def client(override_get_db):
    async with AsyncClient(app=app, base_url="http://test") as test_client:
        yield test_client
