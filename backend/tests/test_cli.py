import pytest

from app import cli
from app.models.user import User, UserRole


def test_create_admin_uses_prompts_and_hashes_password(
    monkeypatch, capsys, test_session_factory
):
    answers = iter(["Initial Admin", "INITIAL@example.com"])
    passwords = iter(["long secure password", "long secure password"])
    monkeypatch.setattr("builtins.input", lambda _prompt: next(answers))
    monkeypatch.setattr(cli, "getpass", lambda _prompt: next(passwords))
    monkeypatch.setattr(cli, "SessionLocal", test_session_factory)

    admin_id = cli.create_admin()

    with test_session_factory() as db:
        admin = db.get(User, admin_id)
        assert admin.email == "initial@example.com"
        assert admin.role == UserRole.ADMIN
        assert admin.password_hash != "long secure password"
    assert "long secure password" not in capsys.readouterr().out


def test_create_admin_refuses_when_an_active_admin_exists(
    monkeypatch, test_session_factory
):
    with test_session_factory() as db:
        db.add(
            User(
                full_name="Existing Admin",
                email="existing@example.com",
                password_hash="unused-test-hash",
                role=UserRole.ADMIN,
                is_active=True,
            )
        )
        db.commit()

    answers = iter(["Another Admin", "another@example.com"])
    passwords = iter(["long secure password", "long secure password"])
    monkeypatch.setattr("builtins.input", lambda _prompt: next(answers))
    monkeypatch.setattr(cli, "getpass", lambda _prompt: next(passwords))
    monkeypatch.setattr(cli, "SessionLocal", test_session_factory)

    with pytest.raises(ValueError, match="active administrator already exists"):
        cli.create_admin()

    with test_session_factory() as db:
        assert db.query(User).count() == 1


@pytest.mark.parametrize(
    "answers,passwords",
    [
        (["", "bad@example.com"], ["long secure password", "long secure password"]),
        (["Initial Admin", "bad-email"], ["long secure password", "long secure password"]),
        (["Initial Admin", "ok@example.com"], ["short", "short"]),
        (["Initial Admin", "ok@example.com"], ["long secure password", "different password"]),
    ],
)
def test_create_admin_rejects_invalid_prompts(
    monkeypatch, test_session_factory, answers, passwords
):
    answers = iter(answers)
    passwords = iter(passwords)
    monkeypatch.setattr("builtins.input", lambda _prompt: next(answers))
    monkeypatch.setattr(cli, "getpass", lambda _prompt: next(passwords))
    monkeypatch.setattr(cli, "SessionLocal", test_session_factory)

    with pytest.raises(ValueError):
        cli.create_admin()

    with test_session_factory() as db:
        assert db.query(User).count() == 0
