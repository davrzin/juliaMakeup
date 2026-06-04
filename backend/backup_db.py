import os
import subprocess
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote, urlparse


BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"
BACKUP_DIR = BASE_DIR / "backups"


def load_env_file() -> dict[str, str]:
    env_values: dict[str, str] = {}

    if not ENV_FILE.exists():
        raise FileNotFoundError("Arquivo .env não encontrado na pasta backend.")

    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()

        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        env_values[key.strip()] = value.strip().strip('"').strip("'")

    return env_values


def normalize_database_url(database_url: str) -> str:
    return database_url.replace("postgresql+psycopg://", "postgresql://")


def parse_database_url(database_url: str):
    parsed = urlparse(normalize_database_url(database_url))

    if parsed.scheme != "postgresql":
        raise ValueError("DATABASE_URL precisa ser PostgreSQL.")

    database_name = parsed.path.lstrip("/")

    if not database_name:
        raise ValueError("Nome do banco não encontrado na DATABASE_URL.")

    return {
        "host": parsed.hostname or "localhost",
        "port": str(parsed.port or 5432),
        "user": unquote(parsed.username or ""),
        "password": unquote(parsed.password or ""),
        "database": database_name,
    }


def create_backup() -> Path:
    env_values = load_env_file()
    database_url = env_values.get("DATABASE_URL", "").strip()

    if not database_url:
        raise ValueError("DATABASE_URL não encontrada no .env.")

    db_config = parse_database_url(database_url)

    BACKUP_DIR.mkdir(exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_file = BACKUP_DIR / f"{db_config['database']}_{timestamp}.dump"

    command = [
        "pg_dump",
        "-h",
        db_config["host"],
        "-p",
        db_config["port"],
        "-U",
        db_config["user"],
        "-d",
        db_config["database"],
        "-F",
        "c",
        "-f",
        str(backup_file),
    ]

    env = os.environ.copy()
    env["PGPASSWORD"] = db_config["password"]

    print("Iniciando backup do banco...")
    print(f"Banco: {db_config['database']}")
    print(f"Destino: {backup_file}")

    try:
        subprocess.run(command, env=env, check=True)
    except FileNotFoundError:
        raise RuntimeError(
            "pg_dump não foi encontrado. Verifique se o PostgreSQL está instalado "
            "e se a pasta bin do PostgreSQL está no PATH do Windows."
        )

    print("Backup criado com sucesso.")
    return backup_file


if __name__ == "__main__":
    try:
        create_backup()
    except Exception as error:
        print(f"Erro ao criar backup: {error}")
        raise