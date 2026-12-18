import asyncio

from alembic import context
from app.database import metadata, sqlite_engine


def apply_migrations(connection):
    context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


async def migrate():
    engine = sqlite_engine(context.config.attributes["db_path"])
    try:
        async with engine.begin() as connection:
            await connection.run_sync(apply_migrations)
    finally:
        await engine.dispose()


asyncio.run(migrate())
