"""place visit time fields

Revision ID: 9a4f9d3c2b1e
Revises: 49c47b1b8d0f
Create Date: 2026-04-20 05:00:00.000000

"""

import sqlalchemy as sa
import sqlmodel.sql.sqltypes
from alembic import op

# revision identifiers, used by Alembic.
revision = "9a4f9d3c2b1e"
down_revision = "49c47b1b8d0f"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("place", schema=None) as batch_op:
        batch_op.add_column(sa.Column("visit_start_time", sqlmodel.sql.sqltypes.AutoString(), nullable=True))
        batch_op.add_column(sa.Column("visit_end_time", sqlmodel.sql.sqltypes.AutoString(), nullable=True))


def downgrade():
    with op.batch_alter_table("place", schema=None) as batch_op:
        batch_op.drop_column("visit_end_time")
        batch_op.drop_column("visit_start_time")
