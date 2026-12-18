import asyncio
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Column,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    delete,
    event,
    func,
    insert,
    select,
    update,
)
from sqlalchemy.engine import URL
from sqlalchemy.ext.asyncio import create_async_engine

metadata = MetaData()
CASCADE = "CASCADE"


def identifier():
    return Column("id", String, primary_key=True)


def session_ref():
    return Column("session_id", ForeignKey("sessions.id", ondelete=CASCADE), nullable=False, index=True)


sessions = Table(
    "sessions", metadata, identifier(), Column("created_at", String, nullable=False, index=True),
    Column("status", String, nullable=False, index=True), Column("source", String, nullable=False),
    Column("objective", JSON), Column("result", JSON), Column("evaluation_id", String),
)
images = Table(
    "images", metadata, identifier(), session_ref(), Column("role", String, nullable=False),
    Column("path", String, nullable=False, unique=True), Column("profile", JSON, nullable=False),
)
events = Table(
    "events", metadata, identifier(), session_ref(), Column("sequence", Integer, nullable=False),
    Column("timestamp", String, nullable=False), Column("type", String, nullable=False),
    Column("agent_id", String), Column("iteration", Integer), Column("correlation_id", String),
    Column("source", String, nullable=False), Column("summary", String, nullable=False),
    Column("payload", JSON, nullable=False),
)
Index("ix_events_session_sequence", events.c.session_id, events.c.sequence, unique=True)
artifacts = Table(
    "artifacts", metadata, identifier(), session_ref(),
    Column("event_id", ForeignKey("events.id", ondelete=CASCADE), unique=True, nullable=False),
    Column("kind", String, index=True, nullable=False), Column("data", JSON, nullable=False),
)
experiences = Table(
    "experiences", metadata, identifier(),
    Column("session_id", ForeignKey("sessions.id", ondelete="SET NULL"), index=True),
    Column("created_at", String, nullable=False), Column("fingerprint", String, unique=True, nullable=False),
    Column("data", JSON, nullable=False),
)
settings = Table("settings", metadata, Column("key", String, primary_key=True), Column("value", JSON))
evaluations = Table(
    "evaluations", metadata, identifier(), Column("created_at", String, nullable=False),
    Column("status", String, nullable=False), Column("config", JSON, nullable=False),
)
trials = Table(
    "trials", metadata, identifier(),
    Column("evaluation_id", ForeignKey("evaluations.id", ondelete=CASCADE), nullable=False, index=True),
    Column("session_id", ForeignKey("sessions.id", ondelete="SET NULL")),
    Column("case_id", String, nullable=False), Column("method", String, nullable=False),
    Column("repetition", Integer, nullable=False), Column("result", JSON),
)
Index("ix_trial_key", trials.c.evaluation_id, trials.c.case_id, trials.c.method, trials.c.repetition, unique=True)


def uid() -> str:
    return str(uuid4())


def timestamp() -> str:
    return datetime.now(UTC).isoformat()


def sqlite_engine(path: Path):
    engine = create_async_engine(URL.create("sqlite+aiosqlite", database=str(path)))

    @event.listens_for(engine.sync_engine, "connect")
    def set_pragmas(connection, _record):
        cursor = connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

    return engine


class Store:
    def __init__(self, path: Path):
        self.path = path
        self.engine = sqlite_engine(path)
        self.writes = asyncio.Lock()
        self.notifications: dict[str, asyncio.Event] = {}

    async def initialize(self, migrations: bool = True):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if migrations:
            from alembic.command import upgrade
            from alembic.config import Config

            config = Config()
            config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
            config.attributes["db_path"] = self.path
            await asyncio.to_thread(upgrade, config, "head")
        else:
            async with self.engine.begin() as connection:
                await connection.run_sync(metadata.create_all)

    def signal(self, session_id: str) -> asyncio.Event:
        return self.notifications.setdefault(session_id, asyncio.Event())

    async def rows(self, statement) -> list[dict]:
        async with self.engine.connect() as connection:
            result = await connection.execute(statement)
            return [dict(row) for row in result.mappings()]

    async def get(self, table: Table, row_id: str) -> dict | None:
        rows = await self.rows(select(table).where(table.c.id == row_id))
        return rows[0] if rows else None

    async def write(self, statement):
        async with self.writes, self.engine.begin() as connection:
            await connection.execute(statement)

    async def session(self, source: str, evaluation_id: str | None = None) -> str:
        session_id = uid()
        await self.write(insert(sessions).values(
            id=session_id, created_at=timestamp(), status="CREATED", source=source, evaluation_id=evaluation_id,
        ))
        await self.record(session_id, source, "SESSION_CREATED", "New optimization session")
        return session_id

    async def record(
        self, session_id: str, source: str, kind: str, summary: str, payload: dict | None = None,
        agent: str | None = None, iteration: int | None = None, correlation: str | None = None,
        artifact: str | None = None, session_changes: dict | None = None,
    ) -> dict:
        async with self.writes, self.engine.begin() as connection:
            sequence = await connection.scalar(
                select(func.coalesce(func.max(events.c.sequence), 0) + 1).where(events.c.session_id == session_id)
            )
            row = {
                "id": uid(), "session_id": session_id, "sequence": sequence, "timestamp": timestamp(), "type": kind,
                "agent_id": agent, "iteration": iteration, "correlation_id": correlation, "source": source,
                "summary": summary, "payload": payload or {},
            }
            await connection.execute(insert(events).values(**row))
            if artifact:
                await connection.execute(insert(artifacts).values(
                    id=uid(), session_id=session_id, event_id=row["id"], kind=artifact, data=row["payload"],
                ))
            if session_changes:
                await connection.execute(update(sessions).where(sessions.c.id == session_id).values(**session_changes))
        self.signal(session_id).set()
        return row

    async def timeline(self, session_id: str, after: int = 0, limit: int = 500) -> list[dict]:
        return await self.rows(select(events).where(
            events.c.session_id == session_id, events.c.sequence > after,
        ).order_by(events.c.sequence).limit(limit))

    async def session_artifacts(self, session_id: str, *kinds: str) -> list[dict]:
        rows = await self.rows(
            select(artifacts.c.data).join(events).where(
                artifacts.c.session_id == session_id, artifacts.c.kind.in_(kinds),
            ).order_by(events.c.sequence)
        )
        return [row["data"] for row in rows]

    async def preference_map(self) -> dict:
        return {row["key"]: row["value"] for row in await self.rows(select(settings))}

    async def clear_experience(self, experience_id: str | None = None):
        statement = delete(experiences)
        if experience_id is not None:
            statement = statement.where(experiences.c.id == experience_id)
        await self.write(statement)
