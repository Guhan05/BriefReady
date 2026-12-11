"""Add client-portal, traceability, checklist and audit columns.

Revision ID: 002
Revises: 001
Create Date: 2026-12-11

The first migration did not create ``audit_logs`` and several later columns
were only ever added by ``init_db()`` at runtime. This migration makes the
schema reproducible from scratch with plain ``alembic upgrade head`` and is
written defensively so it can also run against databases that were already
upgraded by ``init_db()``.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

# revision identifiers, used by Alembic.
revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_names() -> set:
    return set(inspect(op.get_bind()).get_table_names())


def _column_names(table: str) -> set:
    bind = op.get_bind()
    inspector = inspect(bind)
    if table not in inspector.get_table_names():
        return set()
    return {column["name"] for column in inspector.get_columns(table)}


def _add_column_if_missing(table: str, column: sa.Column) -> None:
    if column.name not in _column_names(table):
        op.add_column(table, column)


def upgrade() -> None:
    tables = _table_names()

    # --- audit_logs (missing from 001) -------------------------------------
    if "audit_logs" not in tables:
        audit_action = sa.Enum(
            "user.register",
            "user.login",
            "user.login_failed",
            "user.logout",
            "user.password_change",
            "user.profile_update",
            "project.create",
            "project.update",
            "project.delete",
            "project.analyze",
            "project.export",
            "clarification.add",
            "clarification.answer",
            "clarification.delete",
            "brief.generate",
            "brief.update",
            "brief.export",
            "admin.user_suspend",
            "admin.user_delete",
            name="auditaction",
        )
        op.create_table(
            "audit_logs",
            sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
            sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=True),
            sa.Column("action", audit_action, nullable=False),
            sa.Column("resource_type", sa.String(50), nullable=True),
            sa.Column("resource_id", sa.Uuid(as_uuid=True), nullable=True),
            sa.Column("ip_address", sa.String(45), nullable=True),
            sa.Column("user_agent", sa.Text(), nullable=True),
            sa.Column("request_id", sa.String(50), nullable=True),
            sa.Column("details", sa.JSON(), nullable=True),
            sa.Column("success", sa.String(10), nullable=False, server_default="true"),
            sa.Column("error_message", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_audit_logs_user_id", "audit_logs", ["user_id"])
        op.create_index("ix_audit_logs_action", "audit_logs", ["action"])
        op.create_index("ix_audit_logs_resource_id", "audit_logs", ["resource_id"])
        op.create_index("ix_audit_logs_request_id", "audit_logs", ["request_id"])
        op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])
        op.create_index("ix_audit_user_action", "audit_logs", ["user_id", "action"])
        op.create_index("ix_audit_resource", "audit_logs", ["resource_type", "resource_id"])
        op.create_index("ix_audit_created", "audit_logs", ["created_at"])

    # --- projects ----------------------------------------------------------
    _add_column_if_missing("projects", sa.Column("analysis_data", sa.JSON(), nullable=True))
    _add_column_if_missing("projects", sa.Column("share_token", sa.String(100), nullable=True))
    _add_column_if_missing("projects", sa.Column("share_token_expires_at", sa.DateTime(timezone=True), nullable=True))

    bind = op.get_bind()
    inspector = inspect(bind)
    if "projects" in inspector.get_table_names():
        indexes = {idx["name"] for idx in inspector.get_indexes("projects")}
        if "ix_projects_share_token" not in indexes:
            op.create_index("ix_projects_share_token", "projects", ["share_token"], unique=True)

    # --- clarifications ----------------------------------------------------
    _add_column_if_missing("clarifications", sa.Column("context", sa.Text(), nullable=True))
    _add_column_if_missing("clarifications", sa.Column("ai_suggested_answer", sa.Text(), nullable=True))
    _add_column_if_missing(
        "clarifications",
        sa.Column("source", sa.String(20), nullable=True, server_default="ai"),
    )

    # --- briefs ------------------------------------------------------------
    _add_column_if_missing("briefs", sa.Column("section_statuses", sa.JSON(), nullable=True))
    _add_column_if_missing("briefs", sa.Column("checklist", sa.JSON(), nullable=True))


def downgrade() -> None:
    columns = {
        "projects": ["share_token_expires_at", "share_token", "analysis_data"],
        "clarifications": ["source", "ai_suggested_answer", "context"],
        "briefs": ["checklist", "section_statuses"],
    }
    bind = op.get_bind()
    inspector = inspect(bind)

    if "projects" in inspector.get_table_names():
        indexes = {idx["name"] for idx in inspector.get_indexes("projects")}
        if "ix_projects_share_token" in indexes:
            op.drop_index("ix_projects_share_token", table_name="projects")

    for table, column_names in columns.items():
        if table not in inspector.get_table_names():
            continue
        existing = {column["name"] for column in inspector.get_columns(table)}
        for name in column_names:
            if name in existing:
                op.drop_column(table, name)

    if "audit_logs" in inspector.get_table_names():
        op.drop_table("audit_logs")
