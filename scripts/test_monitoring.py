#!/usr/bin/env python3
"""Quick test that the local server and API monitoring work."""

import os
import sys
from pathlib import Path

import httpx

API_URL = os.environ.get("API_URL", "http://localhost:8000")
AGENT_ENV = Path(__file__).resolve().parents[1] / "agent" / ".env"


def load_agent_token() -> str | None:
    if not AGENT_ENV.exists():
        return os.environ.get("AGENT_TOKEN")
    for line in AGENT_ENV.read_text(encoding="utf-8").splitlines():
        if line.startswith("AGENT_TOKEN="):
            return line.split("=", 1)[1].strip()
    return None


def test_health() -> None:
    response = httpx.get(f"{API_URL}/health", timeout=5.0)
    response.raise_for_status()
    print(f"[OK] API health: {response.json()}")


def test_agent_metrics(token: str) -> None:
    payload = {
        "cpu_usage": 12.5,
        "ram_usage": 45.0,
        "disk_usage": 62.0,
        "network_in": 100.0,
        "network_out": 50.0,
        "uptime_seconds": 3600,
        "processes": [{"pid": 1, "name": "test-process", "cpu_percent": 1.0, "memory_percent": 2.0, "status": "running"}],
    }
    response = httpx.post(
        f"{API_URL}/api/v1/servers/agent/metrics",
        params={"token": token},
        json=payload,
        timeout=5.0,
    )
    response.raise_for_status()
    print("[OK] Agent metrics accepted")


def main() -> None:
    token = load_agent_token()
    if not token:
        print("Run backend/scripts/seed_test_server.py first to create agent/.env")
        sys.exit(1)

    test_health()
    test_agent_metrics(token)
    print("\nAll tests passed.")


if __name__ == "__main__":
    main()
