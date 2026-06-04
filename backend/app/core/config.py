from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file='.env',
        env_file_encoding='utf-8',
        extra='ignore',
    )

    app_name: str = 'Julia Makeup API'
    api_v1_prefix: str = '/api'

    # 'development' | 'production'  -> defina ENVIRONMENT=production no .env do servidor
    environment: str = 'development'

    database_url: str = ''

    # Sem default inseguro. Em produção a app NÃO sobe sem SECRET_KEY forte (ver validador).
    secret_key: str = ''

    # Tokens de curta duração (antes eram ~5 anos).
    # Access token: 12 horas. Sessão do painel admin: 7 dias.
    access_token_expire_minutes: int = 60 * 12
    admin_session_expire_minutes: int = 60 * 24 * 7

    # Origens permitidas no CORS em produção, separadas por vírgula.
    # Ex.: CORS_ALLOW_ORIGINS=https://jumakeup.com.br,https://www.jumakeup.com.br
    cors_allow_origins: str = ''

    # URL pública do site (front), usada para montar o link de confirmação no e-mail.
    # Ex.: FRONTEND_BASE_URL=https://www.jumakeup.com.br  (sem barra no final)
    # Em desenvolvimento, se vazio, o e-mail usa http://localhost:5173.
    frontend_base_url: str = ''

    admin_seed_email: str = 'admin@julia.local'
    admin_seed_password: str = 'Admin123!'

    smtp_host: str = ''
    smtp_port: int = 587
    smtp_user: str = ''
    smtp_password: str = ''
    smtp_from: str = ''

    booking_reminder_enabled: bool = True
    booking_reminder_check_interval_seconds: int = 60
    booking_reminder_lookahead_minutes: int = 60

    admin_login_otp_enabled: bool = True
    admin_login_otp_expire_minutes: int = 10
    admin_login_otp_cooldown_seconds: int = 60
    admin_login_otp_max_attempts: int = 5
    admin_login_otp_code_length: int = 6
    admin_login_otp_return_dev_code: bool = False

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() in {'production', 'prod'}

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_allow_origins.split(',') if origin.strip()]

    @model_validator(mode='after')
    def _validate_secrets(self) -> 'Settings':
        weak_secrets = {'', 'change-me', 'changeme', 'secret', 'dev'}

        if self.is_production:
            # Em produção, falha no boot se o segredo for fraco/ausente.
            if self.secret_key.strip().lower() in weak_secrets:
                raise RuntimeError(
                    'SECRET_KEY ausente ou padrão em produção. '
                    'Defina SECRET_KEY no .env com um valor forte e único '
                    '(ex.: `python -c "import secrets; print(secrets.token_urlsafe(64))"`).'
                )

            # Em produção, exige pelo menos uma origem de CORS configurada.
            if not self.cors_origins_list:
                raise RuntimeError(
                    'CORS_ALLOW_ORIGINS vazio em produção. '
                    'Defina os domínios do front separados por vírgula.'
                )
        else:
            # Em desenvolvimento, mantém a app subindo mesmo sem SECRET_KEY,
            # usando uma chave fixa SÓ para dev (nunca use isso em produção).
            if self.secret_key.strip().lower() in weak_secrets:
                self.secret_key = 'dev-insecure-secret-key-do-not-use-in-production'
                print('[config] AVISO: SECRET_KEY de desenvolvimento em uso. NÃO use em produção.')

        return self


settings = Settings()
