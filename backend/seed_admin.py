import re

from passlib.context import CryptContext

from app.core.config import settings
from app.db.models import User
from app.db.session import SessionLocal

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def validate_admin_credentials(email: str, password: str) -> None:
    if not email or "@" not in email:
        raise ValueError("ADMIN_SEED_EMAIL inválido no .env.")

    if not password:
        raise ValueError("ADMIN_SEED_PASSWORD não configurado no .env.")

    if len(password) < 8:
        raise ValueError("ADMIN_SEED_PASSWORD precisa ter pelo menos 8 caracteres.")

    if not re.search(r"[A-Z]", password):
        raise ValueError("ADMIN_SEED_PASSWORD precisa ter pelo menos uma letra maiúscula.")

    if not re.search(r"[a-z]", password):
        raise ValueError("ADMIN_SEED_PASSWORD precisa ter pelo menos uma letra minúscula.")

    if not re.search(r"\d", password):
        raise ValueError("ADMIN_SEED_PASSWORD precisa ter pelo menos um número.")

    if not re.search(r"[^A-Za-z0-9]", password):
        raise ValueError("ADMIN_SEED_PASSWORD precisa ter pelo menos um caractere especial.")


def main():
    admin_email = settings.admin_seed_email.strip().lower()
    admin_password = settings.admin_seed_password

    validate_admin_credentials(admin_email, admin_password)

    db = SessionLocal()

    try:
        admin = db.query(User).filter(User.email == admin_email).first()

        if admin:
            admin.name = "Júlia"
            admin.password_hash = pwd_context.hash(admin_password)
            admin.role = "admin"
            admin.active = True

            print("Admin atualizado com sucesso.")
        else:
            admin = User(
                name="Júlia",
                email=admin_email,
                phone=None,
                password_hash=pwd_context.hash(admin_password),
                role="admin",
                active=True,
            )

            db.add(admin)

            print("Admin criado com sucesso.")

        db.commit()

        print(f"E-mail do admin: {admin_email}")
        print("Senha definida a partir do ADMIN_SEED_PASSWORD do .env.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()