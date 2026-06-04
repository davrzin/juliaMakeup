"""Testes da configuração (config.py).

Verificam o comportamento de fail-fast em produção e o fallback de desenvolvimento.
Para executar:

    cd backend
    pytest tests/test_config.py
"""
import pytest

from app.core.config import Settings


def test_production_rejects_weak_secret():
    with pytest.raises(Exception):
        Settings(
            environment='production',
            secret_key='change-me',
            cors_allow_origins='https://jumakeup.com.br',
        )


def test_production_rejects_empty_secret():
    with pytest.raises(Exception):
        Settings(
            environment='production',
            secret_key='',
            cors_allow_origins='https://jumakeup.com.br',
        )


def test_production_rejects_empty_cors():
    with pytest.raises(Exception):
        Settings(
            environment='production',
            secret_key='uma-chave-forte-e-bem-aleatoria-aqui-1234567890',
            cors_allow_origins='',
        )


def test_production_accepts_strong_config():
    s = Settings(
        environment='production',
        secret_key='uma-chave-forte-e-bem-aleatoria-aqui-1234567890',
        cors_allow_origins='https://jumakeup.com.br, https://www.jumakeup.com.br',
    )
    assert s.is_production is True
    assert s.cors_origins_list == [
        'https://jumakeup.com.br',
        'https://www.jumakeup.com.br',
    ]


def test_development_uses_dev_fallback_secret():
    s = Settings(environment='development', secret_key='')
    # Em dev, a app sobe com uma chave fixa só para desenvolvimento.
    assert s.secret_key == 'dev-insecure-secret-key-do-not-use-in-production'
    assert s.is_production is False


def test_token_expiry_is_short():
    s = Settings(environment='development', secret_key='qualquer-coisa-dev')
    # Não pode mais ser de ~5 anos. 12h de access token, 7 dias de sessão.
    assert s.access_token_expire_minutes == 60 * 12
    assert s.admin_session_expire_minutes == 60 * 24 * 7
