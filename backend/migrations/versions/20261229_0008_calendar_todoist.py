"""Household calendar selection and opt-in per-member Todoist connections."""

import sqlalchemy as sa
from alembic import op

revision = "20261229_0008"
down_revision = "20261116_0007"


def upgrade() -> None:
    op.create_table(
        "calendar_display",
        sa.Column(
            "household_id",
            sa.String(36),
            sa.ForeignKey("households.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("view", sa.String(12), nullable=False),
        sa.Column("anchor", sa.Date()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "todoist_connections",
        sa.Column(
            "membership_id",
            sa.String(36),
            sa.ForeignKey("household_memberships.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("credentials", sa.Text(), nullable=False),
        sa.Column("project_id", sa.String(80)),
        sa.Column("project_name", sa.Text()),
    )


def downgrade() -> None:
    op.drop_table("todoist_connections")
    op.drop_table("calendar_display")
