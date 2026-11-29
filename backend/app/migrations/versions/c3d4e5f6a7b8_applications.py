"""add_applications_and_records

Revision ID: c3d4e5f6a7b8_applications
Revises: b2c3d4e5f6a7_jobs_profiles
Create Date: 2026-10-28 23:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3d4e5f6a7b8_applications'
down_revision: Union[str, Sequence[str], None] = 'b2c3d4e5f6a7_jobs_profiles'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'applications',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('candidate_id', sa.Integer(), nullable=False),
        sa.Column('job_id', sa.Integer(), nullable=False),
        sa.Column('application_data', sa.Text(), nullable=True),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='DRAFT'),
        sa.Column('submitted_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('current_round', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['candidate_id'], ['users.id'], ),
        sa.ForeignKeyConstraint(['job_id'], ['jobs.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_applications_id'), 'applications', ['id'], unique=False)
    op.create_index(op.f('ix_applications_candidate_id'), 'applications', ['candidate_id'], unique=False)
    op.create_index(op.f('ix_applications_job_id'), 'applications', ['job_id'], unique=False)
    op.create_index(op.f('ix_applications_status'), 'applications', ['status'], unique=False)

    op.create_table(
        'education_records',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('level', sa.String(length=50), nullable=False),
        sa.Column('board_university', sa.String(length=255), nullable=True),
        sa.Column('institution', sa.String(length=255), nullable=True),
        sa.Column('course_degree', sa.String(length=255), nullable=True),
        sa.Column('stream_specialization', sa.String(length=255), nullable=True),
        sa.Column('enrollment_roll_number', sa.String(length=100), nullable=True),
        sa.Column('admission_year', sa.Integer(), nullable=True),
        sa.Column('completion_year', sa.Integer(), nullable=True),
        sa.Column('max_marks', sa.Numeric(precision=10, scale=2), nullable=True),
        sa.Column('marks_obtained', sa.Numeric(precision=10, scale=2), nullable=True),
        sa.Column('percentage', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('cgpa', sa.Numeric(precision=4, scale=2), nullable=True),
        sa.Column('grading_scale', sa.String(length=50), nullable=True),
        sa.Column('result_status', sa.String(length=50), nullable=True),
        sa.Column('backlog_info', sa.Text(), nullable=True),
        sa.Column('is_completed', sa.Boolean(), nullable=False, server_default=sa.text('1')),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_education_records_id'), 'education_records', ['id'], unique=False)
    op.create_index(op.f('ix_education_records_application_id'), 'education_records', ['application_id'], unique=False)

    op.create_table(
        'experience_records',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('employer', sa.String(length=255), nullable=True),
        sa.Column('job_title', sa.String(length=255), nullable=True),
        sa.Column('start_date', sa.Date(), nullable=True),
        sa.Column('end_date', sa.Date(), nullable=True),
        sa.Column('is_current', sa.Boolean(), nullable=False, server_default=sa.text('0')),
        sa.Column('duration_years', sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column('supporting_document_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.ForeignKeyConstraint(['supporting_document_id'], ['documents.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_experience_records_id'), 'experience_records', ['id'], unique=False)
    op.create_index(op.f('ix_experience_records_application_id'), 'experience_records', ['application_id'], unique=False)

    op.create_table(
        'research_publications',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('title', sa.String(length=500), nullable=True),
        sa.Column('authors', sa.Text(), nullable=True),
        sa.Column('venue', sa.String(length=255), nullable=True),
        sa.Column('publication_date', sa.Date(), nullable=True),
        sa.Column('doi', sa.String(length=255), nullable=True),
        sa.Column('publication_url', sa.String(length=500), nullable=True),
        sa.Column('supporting_document_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.ForeignKeyConstraint(['supporting_document_id'], ['documents.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_research_publications_id'), 'research_publications', ['id'], unique=False)
    op.create_index(op.f('ix_research_publications_application_id'), 'research_publications', ['application_id'], unique=False)

    # Extend documents with upload/storage metadata and application link.
    with op.batch_alter_table('documents') as batch_op:
        batch_op.add_column(sa.Column('storage_name', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('category', sa.String(length=100), nullable=True, index=True))
        batch_op.add_column(sa.Column('version', sa.Integer(), nullable=False, server_default='1'))
        batch_op.add_column(sa.Column('application_id', sa.Integer(), nullable=True, index=True))
        batch_op.create_index(batch_op.f('ix_documents_application_id'), ['application_id'], unique=False)
        batch_op.create_foreign_key(
            'fk_documents_application_id', 'applications', ['application_id'], ['id']
        )


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('documents') as batch_op:
        batch_op.drop_constraint('fk_documents_application_id', type_='foreignkey')
        batch_op.drop_index(batch_op.f('ix_documents_application_id'))
        batch_op.drop_column('application_id')
        batch_op.drop_column('version')
        batch_op.drop_column('category')
        batch_op.drop_column('storage_name')

    op.drop_index(op.f('ix_research_publications_application_id'), table_name='research_publications')
    op.drop_index(op.f('ix_research_publications_id'), table_name='research_publications')
    op.drop_table('research_publications')
    op.drop_index(op.f('ix_experience_records_application_id'), table_name='experience_records')
    op.drop_index(op.f('ix_experience_records_id'), table_name='experience_records')
    op.drop_table('experience_records')
    op.drop_index(op.f('ix_education_records_application_id'), table_name='education_records')
    op.drop_index(op.f('ix_education_records_id'), table_name='education_records')
    op.drop_table('education_records')
    op.drop_index(op.f('ix_applications_status'), table_name='applications')
    op.drop_index(op.f('ix_applications_job_id'), table_name='applications')
    op.drop_index(op.f('ix_applications_candidate_id'), table_name='applications')
    op.drop_index(op.f('ix_applications_id'), table_name='applications')
    op.drop_table('applications')
