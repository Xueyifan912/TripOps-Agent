from __future__ import annotations

from typing import Any

_SENSITIVE_KEY_FRAGMENTS = (
    "apikey",
    "token",
    "secret",
    "password",
    "credential",
    "authorization",
    "auth",
)


def is_sensitive_key(key: str) -> bool:
    normalized = "".join(char for char in key.lower() if char.isalnum())
    return any(fragment in normalized for fragment in _SENSITIVE_KEY_FRAGMENTS)


def redact_sensitive_values(value: Any) -> Any:
    if isinstance(value, dict):
        return {
            key: redact_sensitive_values(val)
            for key, val in value.items()
            if not is_sensitive_key(str(key))
        }
    if isinstance(value, list):
        return [redact_sensitive_values(item) for item in value]
    return value
