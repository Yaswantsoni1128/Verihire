"""add_jobs_and_profiles

Revision ID: b2c3d4e5f6a7_jobs_profiles
Revises: a1b2c3d4e5f6_auth_tables
Create Date: 2026-10-28 23:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b2c3d4e5f6a7_jobs_profiles'
down_revision: Union[str, Sequence[str], None] = 'a1b2c3d4e5f6_auth_tables'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'jobs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('organization', sa.String(length=255), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('responsibilities', sa.Text(), nullable=True),
        sa.Column('required_qualifications', sa.Text(), nullable=True),
        sa.Column('required_documents', sa.Text(), nullable=True),
        sa.Column('application_instructions', sa.Text(), nullable=True),
        sa.Column('min_education_level', sa.String(length=50), nullable=True),
        sa.Column('max_education_level', sa.String(length=50), nullable=True),
        sa.Column('min_graduation_year', sa.Integer(), nullable=True),
        sa.Column('max_graduation_year', sa.Integer(), nullable=True),
        sa.Column('min_marks_percentage', sa.Float(), nullable=True),
        sa.Column('min_cgpa', sa.Float(), nullable=True),
        sa.Column('backlog_allowed', sa.Boolean(), nullable=False, server_default=sa.text('0')),
        sa.Column('min_experience_years', sa.Float(), nullable=True),
        sa.Column('application_open_date', sa.DateTime(timezone=True), nullable=True),
        sa.Column('application_deadline', sa.DateTime(timezone=True), nullable=True),
        sa.Column('recruitment_rounds', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='draft'),
        sa.Column('created_by', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_jobs_id'), 'jobs', ['id'], unique=False)
    op.create_index(op.f('ix_jobs_title'), 'jobs', ['title'], unique=False)
    op.create_index(op.f('ix_jobs_status'), 'jobs', ['status'], unique=False)
    op.create_index(op.f('ix_jobs_created_by'), 'jobs', ['created_by'], unique=False)

    op.create_table(
        'job_eligibility_rules',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('job_id', sa.Integer(), nullable=False),
        sa.Column('rule_id', sa.String(length=100), nullable=False),
        sa.Column('rule_type', sa.String(length=50), nullable=False),
        sa.Column('field', sa.String(length=100), nullable=True),
        sa.Column('operator', sa.String(length=50), nullable=True),
        sa.Column('required_value', sa.Text(), nullable=True),
        sa.Column('is_required', sa.Boolean(), nullable=False, server_default=sa.text('1')),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['job_id'], ['jobs.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_job_eligibility_rules_id'), 'job_eligibility_rules', ['id'], unique=False)
    op.create_index(op.f('ix_job_eligibility_rules_job_id'), 'job_eligibility_rules', ['job_id'], unique=False)
    op.create_index(op.f('ix_job_eligibility_rules_rule_id'), 'job_eligibility_rules', ['rule_id'], unique=False)

    op.create_table(
        'candidate_profiles',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('phone', sa.String(length=50), nullable=True),
        sa.Column('date_of_birth', sa.DateTime(timezone=True), nullable=True),
        sa.Column('current_location', sa.String(length=255), nullable=True),
        sa.Column('profile_id', sa.String(length=100), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_candidate_profiles_id'), 'candidate_profiles', ['id'], unique=False)
    op.create_index(op.f('ix_candidate_profiles_user_id'), 'candidate_profiles', ['user_id'], unique=True)
    op.create_index(op.f('ix_candidate_profiles_profile_id'), 'candidate_profiles', ['profile_id'], unique=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_candidate_profiles_profile_id'), table_name='candidate_profiles')
    op.drop_index(op.f('ix_candidate_profiles_user_id'), table_name='candidate_profiles')
    op.drop_index(op.f('ix_candidate_profiles_id'), table_name='candidate_profiles')
    op.drop_table('candidate_profiles')
    op.drop_index(op.f('ix_job_eligibility_rules_rule_id'), table_name='job_eligibility_rules')
    op.drop_index(op.f('ix_job_eligibility_rules_job_id'), table_name='job_eligibility_rules')
    op.drop_index(op.f('ix_job_eligibility_rules_id'), table_name='job_eligibility_rules')
    op.drop_table('job_eligibility_rules')
    op.drop_index(op.f('ix_jobs_created_by'), table_name='jobs')
    op.drop_index(op.f('ix_jobs_status'), table_name='jobs')
    op.drop_index(op.f('ix_jobs_title'), table_name='jobs')
    op.drop_index(op.f('ix_jobs_id'), table_name='jobs')
    op.drop_table('jobs')
