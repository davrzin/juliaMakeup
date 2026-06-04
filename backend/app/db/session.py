from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _create_postgres_engine():
    database_url = settings.database_url.strip()

    if not database_url:
        raise RuntimeError(
            'DATABASE_URL não configurado. Configure o PostgreSQL no arquivo .env.'
        )

    if database_url.startswith('sqlite'):
        raise RuntimeError(
            'SQLite está desativado. Configure uma DATABASE_URL do PostgreSQL.'
        )

    valid_postgres_prefixes = (
        'postgresql://',
        'postgresql+psycopg://',
        'postgresql+psycopg2://',
    )

    if not database_url.startswith(valid_postgres_prefixes):
        raise RuntimeError(
            'DATABASE_URL inválida. Use uma conexão PostgreSQL.'
        )

    return create_engine(
        database_url,
        future=True,
        pool_pre_ping=True,
    )


engine = _create_postgres_engine()

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()