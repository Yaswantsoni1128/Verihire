"""add_eligibility_and_workflow

Revision ID: e5f6a7b8c9d0_eligibility_workflow
Revises: d4e5f6a7b8c9_verification_pipeline
Create Date: 2026-10-29 00:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c9d0_eligibility_workflow'
down_revision: Union[str, Sequence[str], None] = 'd4e5f6a7b8c9_verification_pipeline'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'eligibility_evaluations',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('job_id', sa.Integer(), nullable=False),
        sa.Column('rules_version', sa.String(length=100), nullable=True),
        sa.Column('overall_result', sa.String(length=50), nullable=False),
        sa.Column('evaluated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.ForeignKeyConstraint(['job_id'], ['jobs.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_eligibility_evaluations_id'), 'eligibility_evaluations', ['id'], unique=False)
    op.create_index(op.f('ix_eligibility_evaluations_application_id'), 'eligibility_evaluations', ['application_id'], unique=False)
    op.create_index(op.f('ix_eligibility_evaluations_job_id'), 'eligibility_evaluations', ['job_id'], unique=False)
    op.create_index(op.f('ix_eligibility_evaluations_overall_result'), 'eligibility_evaluations', ['overall_result'], unique=False)

    op.create_table(
        'eligibility_rule_results',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('evaluation_id', sa.Integer(), nullable=False),
        sa.Column('rule_id', sa.String(length=100), nullable=False),
        sa.Column('rule_type', sa.String(length=50), nullable=True),
        sa.Column('field', sa.String(length=100), nullable=True),
        sa.Column('operator', sa.String(length=50), nullable=True),
        sa.Column('evaluated_value', sa.Text(), nullable=True),
        sa.Column('required_value', sa.Text(), nullable=True),
        sa.Column('outcome', sa.String(length=50), nullable=False),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['evaluation_id'], ['eligibility_evaluations.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_eligibility_rule_results_id'), 'eligibility_rule_results', ['id'], unique=False)
    op.create_index(op.f('ix_eligibility_rule_results_evaluation_id'), 'eligibility_rule_results', ['evaluation_id'], unique=False)
    op.create_index(op.f('ix_eligibility_rule_results_rule_id'), 'eligibility_rule_results', ['rule_id'], unique=False)
    op.create_index(op.f('ix_eligibility_rule_results_outcome'), 'eligibility_rule_results', ['outcome'], unique=False)

    op.create_table(
        'application_status_history',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('from_status', sa.String(length=50), nullable=True),
        sa.Column('to_status', sa.String(length=50), nullable=False),
        sa.Column('actor_type', sa.String(length=50), nullable=True),
        sa.Column('actor_id', sa.Integer(), nullable=True),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_application_status_history_id'), 'application_status_history', ['id'], unique=False)
    op.create_index(op.f('ix_application_status_history_application_id'), 'application_status_history', ['application_id'], unique=False)
    op.create_index(op.f('ix_application_status_history_to_status'), 'application_status_history', ['to_status'], unique=False)

    op.create_table(
        'review_tasks',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('task_type', sa.String(length=50), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='open'),
        sa.Column('assigned_to', sa.Integer(), nullable=True),
        sa.Column('priority', sa.String(length=20), nullable=False, server_default='normal'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('resolved_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_review_tasks_id'), 'review_tasks', ['id'], unique=False)
    op.create_index(op.f('ix_review_tasks_application_id'), 'review_tasks', ['application_id'], unique=False)
    op.create_index(op.f('ix_review_tasks_task_type'), 'review_tasks', ['task_type'], unique=False)
    op.create_index(op.f('ix_review_tasks_status'), 'review_tasks', ['status'], unique=False)
    op.create_index(op.f('ix_review_tasks_assigned_to'), 'review_tasks', ['assigned_to'], unique=False)

    op.create_table(
        'review_decisions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('review_task_id', sa.Integer(), nullable=True),
        sa.Column('application_id', sa.Integer(), nullable=False),
        sa.Column('reviewer_id', sa.Integer(), nullable=False),
        sa.Column('decision', sa.String(length=50), nullable=False),
        sa.Column('reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ),
        sa.ForeignKeyConstraint(['review_task_id'], ['review_tasks.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_review_decisions_id'), 'review_decisions', ['id'], unique=False)
    op.create_index(op.f('ix_review_decisions_review_task_id'), 'review_decisions', ['review_task_id'], unique=False)
    op.create_index(op.f('ix_review_decisions_application_id'), 'review_decisions', ['application_id'], unique=False)
    op.create_index(op.f('ix_review_decisions_reviewer_id'), 'review_decisions', ['reviewer_id'], unique=False)
    op.create_index(op.f('ix_review_decisions_decision'), 'review_decisions', ['decision'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_review_decisions_decision'), table_name='review_decisions')
    op.drop_index(op.f('ix_review_decisions_reviewer_id'), table_name='review_decisions')
    op.drop_index(op.f('ix_review_decisions_application_id'), table_name='review_decisions')
    op.drop_index(op.f('ix_review_decisions_review_task_id'), table_name='review_decisions')
    op.drop_index(op.f('ix_review_decisions_id'), table_name='review_decisions')
    op.drop_table('review_decisions')
    op.drop_index(op.f('ix_review_tasks_assigned_to'), table_name='review_tasks')
    op.drop_index(op.f('ix_review_tasks_status'), table_name='review_tasks')
    op.drop_index(op.f('ix_review_tasks_task_type'), table_name='review_tasks')
    op.drop_index(op.f('ix_review_tasks_application_id'), table_name='review_tasks')
    op.drop_index(op.f('ix_review_tasks_id'), table_name='review_tasks')
    op.drop_table('review_tasks')
    op.drop_index(op.f('ix_application_status_history_to_status'), table_name='application_status_history')
    op.drop_index(op.f('ix_application_status_history_application_id'), table_name='application_status_history')
    op.drop_index(op.f('ix_application_status_history_id'), table_name='application_status_history')
    op.drop_table('application_status_history')
    op.drop_index(op.f('ix_eligibility_rule_results_outcome'), table_name='eligibility_rule_results')
    op.drop_index(op.f('ix_eligibility_rule_results_rule_id'), table_name='eligibility_rule_results')
    op.drop_index(op.f('ix_eligibility_rule_results_evaluation_id'), table_name='eligibility_rule_results')
    op.drop_index(op.f('ix_eligibility_rule_results_id'), table_name='eligibility_rule_results')
    op.drop_table('eligibility_rule_results')
    op.drop_index(op.f('ix_eligibility_evaluations_overall_result'), table_name='eligibility_evaluations')
    op.drop_index(op.f('ix_eligibility_evaluations_job_id'), table_name='eligibility_evaluations')
    op.drop_index(op.f('ix_eligibility_evaluations_application_id'), table_name='eligibility_evaluations')
    op.drop_index(op.f('ix_eligibility_evaluations_id'), table_name='eligibility_evaluations')
    op.drop_table('eligibility_evaluations')
