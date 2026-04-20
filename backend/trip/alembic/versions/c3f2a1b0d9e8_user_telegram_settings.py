"""user telegram settings

Revision ID: c3f2a1b0d9e8
Revises: ab12cd34ef56
Create Date: 2026-04-20 06:50:00.000000

"""

import sqlalchemy as sa
import sqlmodel.sql.sqltypes
from alembic import op

# revision identifiers, used by Alembic.
revision = "c3f2a1b0d9e8"
down_revision = "ab12cd34ef56"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("user", schema=None) as batch_op:
        batch_op.add_column(sa.Column("telegram_enabled", sa.Boolean(), nullable=True))
        batch_op.add_column(sa.Column("telegram_bot_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True))
        batch_op.add_column(sa.Column("telegram_bot_token", sqlmodel.sql.sqltypes.AutoString(), nullable=True))
        batch_op.add_column(sa.Column("telegram_chat_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True))


def downgrade():
    with op.batch_alter_table("user", schema=None) as batch_op:
        batch_op.drop_column("telegram_chat_id")
        batch_op.drop_column("telegram_bot_token")
        batch_op.drop_column("telegram_bot_id")
        batch_op.drop_column("telegram_enabled")
