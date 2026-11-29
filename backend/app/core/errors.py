"""Safe API error responses. Logs stay on the server."""

import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

logger = logging.getLogger("verihire.api")


def _client_detail(status_code: int, detail: object) -> str:
    if status_code >= 500:
        return "Something went wrong. Please try again."
    if isinstance(detail, str) and detail.strip():
        return detail[:400]
    return "The request could not be completed."


def install_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields: list[str] = []
        for item in exc.errors():
            location = [str(part) for part in item.get("loc", []) if part not in ("body", "query")]
            label = ".".join(location)
            message = str(item.get("msg", "Invalid value"))
            fields.append(f"{label}: {message}" if label else message)
        return JSONResponse(
            status_code=422,
            content={
                "detail": "Some fields need to be corrected.",
                "fields": fields[:8],
            },
        )

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
        if exc.status_code >= 500:
            logger.error("HTTP %s %s", exc.status_code, request.url.path)
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": _client_detail(exc.status_code, exc.detail)},
        )

    @app.exception_handler(IntegrityError)
    async def integrity_error(request: Request, exc: IntegrityError) -> JSONResponse:
        logger.warning("Integrity error on %s", request.url.path)
        return JSONResponse(
            status_code=409,
            content={"detail": "That record already exists or conflicts with saved data."},
        )

    @app.exception_handler(SQLAlchemyError)
    async def database_error(request: Request, exc: SQLAlchemyError) -> JSONResponse:
        logger.exception("Database error on %s", request.url.path)
        return JSONResponse(
            status_code=503,
            content={"detail": "The database is unavailable. Please try again."},
        )

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s", request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": "Something went wrong. Please try again."},
        )
