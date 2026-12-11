"""Shared SlowAPI limiter.

A single instance is created here and attached to ``app.state.limiter`` so that
route decorators, the exception handler and the per-IP key function all agree.
Keeping it in one module avoids the "everyone shares one bucket" failure mode
that happens when several independent ``Limiter`` instances are declared.
"""

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

# ``get_remote_address`` reads ``request.client.host``. Behind a reverse proxy
# this is only the real client IP when uvicorn runs with ``--proxy-headers`` and
# ``--forwarded-allow-ips`` (configured in the Dockerfile / render.yaml).
limiter = Limiter(
    key_func=get_remote_address,
    enabled=settings.RATE_LIMIT_ENABLED,
)

__all__ = ["limiter"]
