"""place visit dates and activities

Revision ID: ab12cd34ef56
Revises: 9a4f9d3c2b1e
Create Date: 2026-04-20 06:00:00.000000

"""

import sqlalchemy as sa
import sqlmodel.sql.sqltypes
from alembic import op

# revision identifiers, used by Alembic.
revision = "ab12cd34ef56"
down_revision = "9a4f9d3c2b1e"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("place", schema=None) as batch_op:
        batch_op.add_column(sa.Column("activities", sqlmodel.sql.sqltypes.AutoString(), nullable=True))
        batch_op.add_column(sa.Column("visit_start_date", sa.Date(), nullable=True))
        batch_op.add_column(sa.Column("visit_end_date", sa.Date(), nullable=True))


def downgrade():
    with op.batch_alter_table("place", schema=None) as batch_op:
        batch_op.drop_column("visit_end_date")
        batch_op.drop_column("visit_start_date")
        batch_op.drop_column("activities")
