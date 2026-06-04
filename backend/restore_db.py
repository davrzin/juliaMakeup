import os
import subprocess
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


def list_backup_files() -> list[Path]:
    if not BACKUP_DIR.exists():
        return []

    return sorted(
        BACKUP_DIR.glob("*.dump"),
        key=lambda file: file.stat().st_mtime,
        reverse=True,
    )


def choose_backup_file() -> Path:
    backup_files = list_backup_files()

    if not backup_files:
        raise FileNotFoundError("Nenhum backup .dump encontrado na pasta backend/backups.")

    print("\nBackups encontrados:\n")

    for index, backup_file in enumerate(backup_files, start=1):
        size_mb = backup_file.stat().st_size / (1024 * 1024)
        print(f"{index}. {backup_file.name} ({size_mb:.2f} MB)")

    print()

    selected = input("Digite o número do backup que deseja restaurar: ").strip()

    if not selected.isdigit():
        raise ValueError("Opção inválida.")

    selected_index = int(selected)

    if selected_index < 1 or selected_index > len(backup_files):
        raise ValueError("Opção fora da lista.")

    return backup_files[selected_index - 1]


def restore_backup() -> None:
    env_values = load_env_file()
    database_url = env_values.get("DATABASE_URL", "").strip()

    if not database_url:
        raise ValueError("DATABASE_URL não encontrada no .env.")

    db_config = parse_database_url(database_url)
    backup_file = choose_backup_file()

    print("\nATENÇÃO:")
    print("Essa restauração pode substituir os dados atuais do banco.")
    confirmation = input("Digite RESTAURAR para continuar: ").strip()

    if confirmation != "RESTAURAR":
        print("Restauração cancelada.")
        return

    command = [
        "pg_restore",
        "-h",
        db_config["host"],
        "-p",
        db_config["port"],
        "-U",
        db_config["user"],
        "-d",
        db_config["database"],
        "--clean",
        "--if-exists",
        "--no-owner",
        "--no-privileges",
        str(backup_file),
    ]

    env = os.environ.copy()
    env["PGPASSWORD"] = db_config["password"]

    print("\nIniciando restauração...")
    print(f"Banco: {db_config['database']}")
    print(f"Backup: {backup_file}")

    try:
        subprocess.run(command, env=env, check=True)
    except FileNotFoundError:
        raise RuntimeError(
            "pg_restore não foi encontrado. Verifique se o PostgreSQL está instalado "
            "e se a pasta bin do PostgreSQL está no PATH do Windows."
        )

    print("\nBackup restaurado com sucesso.")


if __name__ == "__main__":
    try:
        restore_backup()
    except Exception as error:
        print(f"Erro ao restaurar backup: {error}")
        raise