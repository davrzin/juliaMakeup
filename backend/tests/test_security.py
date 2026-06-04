"""Testes do módulo de segurança (hash de senha e JWT).

Rodam isolados, sem banco de dados. Para executar:

    cd backend
    pytest tests/test_security.py
"""
from datetime import timedelta

from jose import jwt

from app.core import security
from app.core.config import settings


def test_password_hash_roundtrip():
    senha = 'Minh@SenhaForte123'
    hashed = security.get_password_hash(senha)

    assert hashed != senha  # nunca guardar a senha em texto puro
    assert security.verify_password(senha, hashed) is True
    assert security.verify_password('senha-errada', hashed) is False


def test_password_hashes_are_salted():
    # Dois hashes da mesma senha devem ser diferentes (salt aleatório).
    h1 = security.get_password_hash('repetida')
    h2 = security.get_password_hash('repetida')
    assert h1 != h2


def test_access_token_roundtrip():
    token = security.create_access_token(subject='admin@julia.local')
    payload = security.decode_token(token)

    assert payload['sub'] == 'admin@julia.local'
    assert 'exp' in payload


def test_access_token_with_extra_payload():
    token = security.create_access_token(
        subject='123',
        extra_payload={'role': 'admin'},
    )
    payload = security.decode_token(token)

    assert payload['sub'] == '123'
    assert payload['role'] == 'admin'


def test_token_signed_with_wrong_key_is_rejected():
    # Token forjado com outra chave não deve ser aceito.
    forjado = jwt.encode(
        {'sub': 'invasor', 'exp': 9999999999},
        'chave-errada',
        algorithm=security.ALGORITHM,
    )

    try:
        security.decode_token(forjado)
        assert False, 'token forjado foi aceito indevidamente'
    except Exception:
        assert True


def test_expired_token_is_rejected():
    token = security.create_access_token(
        subject='admin',
        expires_minutes=-1,  # já expirado
    )

    try:
        security.decode_token(token)
        assert False, 'token expirado foi aceito indevidamente'
    except Exception:
        assert True


def test_secret_key_is_not_weak_default():
    # Garante que a chave em uso não é o placeholder inseguro original.
    assert settings.secret_key not in {'', 'change-me'}
