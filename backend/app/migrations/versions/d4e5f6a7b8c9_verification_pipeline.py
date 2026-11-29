"""add_verification_pipeline

Revision ID: d4e5f6a7b8c9_verification_pipeline
Revises: c3d4e5f6a7b8_applications
Create Date: 2026-10-29 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd4e5f6a7b8c9_verification_pipeline'
down_revision: Union[str, Sequence[str], None] = 'c3d4e5f6a7b8_applications'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'verification_runs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='PENDING'),
        sa.Column('overall_outcome', sa.String(length=50), nullable=True),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_verification_runs_id'), 'verification_runs', ['id'], unique=False)
    op.create_index(op.f('ix_verification_runs_application_id'), 'verification_runs', ['application_id'], unique=False)
    op.create_index(op.f('ix_verification_runs_status'), 'verification_runs', ['status'], unique=False)

    op.create_table(
        'extracted_fields',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('verification_run_id', sa.Integer(), nullable=False),
        sa.Column('document_id', sa.Integer(), nullable=True),
        sa.Column('field_name', sa.String(length=100), nullable=False),
        sa.Column('extracted_value', sa.Text(), nullable=True),
        sa.Column('page_reference', sa.String(length=50), nullable=True),
        sa.Column('extraction_method', sa.String(length=50), nullable=True),
        sa.Column('confidence_score', sa.Numeric(precision=4, scale=3), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ),
        sa.ForeignKeyConstraint(['verification_run_id'], ['verification_runs.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_extracted_fields_id'), 'extracted_fields', ['id'], unique=False)
    op.create_index(op.f('ix_extracted_fields_verification_run_id'), 'extracted_fields', ['verification_run_id'], unique=False)
    op.create_index(op.f('ix_extracted_fields_document_id'), 'extracted_fields', ['document_id'], unique=False)
    op.create_index(op.f('ix_extracted_fields_field_name'), 'extracted_fields', ['field_name'], unique=False)

    op.create_table(
        'field_comparisons',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('verification_run_id', sa.Integer(), nullable=False),
        sa.Column('field_name', sa.String(length=100), nullable=False),
        sa.Column('form_value', sa.Text(), nullable=True),
        sa.Column('extracted_value', sa.Text(), nullable=True),
        sa.Column('matched', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('similarity_score', sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['verification_run_id'], ['verification_runs.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_field_comparisons_id'), 'field_comparisons', ['id'], unique=False)
    op.create_index(op.f('ix_field_comparisons_verification_run_id'), 'field_comparisons', ['verification_run_id'], unique=False)
    op.create_index(op.f('ix_field_comparisons_field_name'), 'field_comparisons', ['field_name'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_field_comparisons_field_name'), table_name='field_comparisons')
    op.drop_index(op.f('ix_field_comparisons_verification_run_id'), table_name='field_comparisons')
    op.drop_index(op.f('ix_field_comparisons_id'), table_name='field_comparisons')
    op.drop_table('field_comparisons')
    op.drop_index(op.f('ix_extracted_fields_field_name'), table_name='extracted_fields')
    op.drop_index(op.f('ix_extracted_fields_document_id'), table_name='extracted_fields')
    op.drop_index(op.f('ix_extracted_fields_verification_run_id'), table_name='extracted_fields')
    op.drop_index(op.f('ix_extracted_fields_id'), table_name='extracted_fields')
    op.drop_table('extracted_fields')
    op.drop_index(op.f('ix_verification_runs_status'), table_name='verification_runs')
    op.drop_index(op.f('ix_verification_runs_application_id'), table_name='verification_runs')
    op.drop_index(op.f('ix_verification_runs_id'), table_name='verification_runs')
    op.drop_table('verification_runs')
