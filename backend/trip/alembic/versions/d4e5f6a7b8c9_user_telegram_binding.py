"""user telegram binding

Revision ID: d4e5f6a7b8c9
Revises: c3f2a1b0d9e8
Create Date: 2026-04-20 07:05:00.000000

"""

import sqlalchemy as sa
import sqlmodel.sql.sqltypes
from alembic import op

# revision identifiers, used by Alembic.
revision = "d4e5f6a7b8c9"
down_revision = "c3f2a1b0d9e8"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("user", schema=None) as batch_op:
        batch_op.add_column(sa.Column("telegram_bind_code", sqlmodel.sql.sqltypes.AutoString(), nullable=True))
        batch_op.add_column(sa.Column("telegram_bind_code_expires", sa.DateTime(), nullable=True))
        batch_op.add_column(sa.Column("telegram_webhook_secret", sqlmodel.sql.sqltypes.AutoString(), nullable=True))


def downgrade():
    with op.batch_alter_table("user", schema=None) as batch_op:
        batch_op.drop_column("telegram_webhook_secret")
        batch_op.drop_column("telegram_bind_code_expires")
        batch_op.drop_column("telegram_bind_code")
