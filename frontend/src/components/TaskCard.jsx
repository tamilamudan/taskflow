import { memo } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  formatDueDate,
  formatDueTime,
  isTaskOverdue,
} from '../utils/dateUtils';

const PRIORITY_CLASS = {
  Low: 'badge-priority-low',
  Medium: 'badge-priority-medium',
  High: 'badge-priority-high',
};

const STATUS_CLASS = {
  Pending: 'status-pending',
  'In Progress': 'status-in-progress',
  Completed: 'status-completed',
};

function TaskCard({
  task,
  onToggleComplete,
  onStatusChange,
  onEdit,
  onDelete,
  busy = false,
}) {
  const isCompleted = task.status === 'Completed';
  const overdue = isTaskOverdue(task);
  const formattedDate = formatDueDate(task.due_date);
  const formattedTime = formatDueTime(task.due_time);

  return (
    <article
      className={`task-card${overdue ? ' overdue' : ''}${
        isCompleted ? ' completed' : ''
      }`}
    >
      <button
        type="button"
        className={`task-checkbox${isCompleted ? ' checked' : ''}`}
        onClick={() => onToggleComplete(task)}
        disabled={busy}
        aria-pressed={isCompleted}
        aria-label={
          isCompleted
            ? `Reopen task "${task.title}"`
            : `Mark "${task.title}" as completed`
        }
        title={isCompleted ? 'Reopen task' : 'Mark as completed'}
      >
        <Check size={14} strokeWidth={3} />
      </button>

      <div className="task-body">
        <div className="task-top-row">
          <button
            type="button"
            className="task-title-trigger"
            onClick={() => onEdit(task)}
            disabled={busy}
            title="Click to view or edit task"
          >
            <h3 className={`task-title${isCompleted ? ' completed' : ''}`}>
              {task.title}
            </h3>
          </button>

          <div className="task-actions">
            <button
              type="button"
              className="btn-icon"
              onClick={() => onEdit(task)}
              disabled={busy}
              aria-label={`Edit task "${task.title}"`}
              title="Edit task"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="btn-icon danger"
              onClick={() => onDelete(task)}
              disabled={busy}
              aria-label={`Delete task "${task.title}"`}
              title="Delete task"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {task.description ? (
          <p className={`task-description${isCompleted ? ' completed' : ''}`}>
            {task.description}
          </p>
        ) : null}

        <div className="task-meta-row">
          <span
            className={`badge ${
              PRIORITY_CLASS[task.priority] || 'badge-priority-medium'
            }`}
          >
            <span className="priority-dot" aria-hidden="true" />
            {task.priority}
          </span>

          <select
            className={`status-select-pill ${
              STATUS_CLASS[task.status] || 'status-pending'
            }`}
            value={task.status}
            disabled={busy}
            aria-label={`Status for "${task.title}"`}
            onChange={(e) => onStatusChange(task, e.target.value)}
          >
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          {formattedDate ? (
            <span className={`task-due-chip${overdue ? ' overdue' : ''}`}>
              <Calendar size={13} />
              <span>{formattedDate}</span>
              {formattedTime ? (
                <>
                  <span className="chip-separator" aria-hidden="true">
                    &bull;
                  </span>
                  <Clock size={13} />
                  <span>{formattedTime}</span>
                </>
              ) : null}
            </span>
          ) : formattedTime ? (
            <span className="task-due-chip">
              <Clock size={13} />
              <span>{formattedTime}</span>
            </span>
          ) : null}

          {overdue ? (
            <span className="badge badge-overdue">
              <AlertCircle size={12} />
              Overdue
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default memo(TaskCard);
