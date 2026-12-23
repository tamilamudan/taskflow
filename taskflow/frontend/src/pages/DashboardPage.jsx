import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Layers,
  ListTodo,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';
import TaskCard from '../components/TaskCard';
import TaskModal from '../components/TaskModal';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import Toast from '../components/Toast';
import {
  formatHeaderDate,
  getLocalTodayString,
  normalizeDateString,
} from '../utils/dateUtils';

const TAB_META = {
  'my-tasks': {
    label: 'My Tasks',
    subtitle: 'All active tasks in your workspace',
  },
  today: {
    label: 'Today',
    subtitle: 'Tasks scheduled for today',
  },
  upcoming: {
    label: 'Upcoming',
    subtitle: 'Tasks scheduled for future dates',
  },
  completed: {
    label: 'Completed',
    subtitle: 'Finished tasks you can reopen anytime',
  },
};

const STATUS_STAT_KEY = {
  Pending: 'pending',
  'In Progress': 'inProgress',
  Completed: 'completed',
};

function applyStatsDelta(prev, oldStatus, newStatus) {
  if (oldStatus === newStatus) return prev;
  const next = { ...prev };
  if (!oldStatus && newStatus) {
    next.total += 1;
    const addKey = STATUS_STAT_KEY[newStatus];
    if (addKey) next[addKey] += 1;
    return next;
  }
  if (oldStatus && !newStatus) {
    next.total = Math.max(0, next.total - 1);
    const subKey = STATUS_STAT_KEY[oldStatus];
    if (subKey) next[subKey] = Math.max(0, next[subKey] - 1);
    return next;
  }
  const subKey = STATUS_STAT_KEY[oldStatus];
  const addKey = STATUS_STAT_KEY[newStatus];
  if (subKey) next[subKey] = Math.max(0, next[subKey] - 1);
  if (addKey) next[addKey] += 1;
  return next;
}

function getEmptyStateContent(activeTab, hasActiveFilters) {
  if (hasActiveFilters) {
    return {
      icon: Search,
      title: 'No matching tasks found',
      text: 'Try adjusting your search query or clearing your active filters.',
      showClear: true,
    };
  }

  switch (activeTab) {
    case 'today':
      return {
        icon: CalendarDays,
        title: 'Nothing due today',
        text: 'You have no active tasks scheduled for today. Enjoy the clarity or add a task for today.',
      };
    case 'upcoming':
      return {
        icon: CalendarClock,
        title: 'No upcoming tasks',
        text: 'Tasks scheduled for future dates will appear here so you can plan ahead.',
      };
    case 'completed':
      return {
        icon: CheckCircle2,
        title: 'No completed tasks yet',
        text: 'Check off tasks as you finish them and they will move here automatically.',
      };
    case 'my-tasks':
    default:
      return {
        icon: ListTodo,
        title: 'All caught up!',
        text: 'You have no active tasks right now. Click "Add Task" to create your next task.',
      };
  }
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const searchInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('my-tasks');
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('due_date_asc');

  const [loadingTasks, setLoadingTasks] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [busyTaskId, setBusyTaskId] = useState(null);

  const [taskModalState, setTaskModalState] = useState({
    isOpen: false,
    mode: 'add',
    task: null,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const localToday = getLocalTodayString();
  const formattedHeaderDate = useMemo(() => formatHeaderDate(), []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const effectiveApiStatus =
    activeTab === 'completed'
      ? 'Completed'
      : statusFilter !== 'all' &&
          (activeTab === 'my-tasks' || statusFilter !== 'Completed')
        ? statusFilter
        : null;

  const fetchTasks = useCallback(async () => {
    setLoadingTasks(true);
    setFetchError('');
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (priorityFilter !== 'all') params.priority = priorityFilter;
      if (sortBy) params.sort = sortBy;
      if (effectiveApiStatus) params.status = effectiveApiStatus;

      const { data } = await api.get('/tasks', { params });
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);

      if (data.stats) {
        setStats({
          total: data.stats.total ?? 0,
          pending: data.stats.pending ?? 0,
          inProgress: data.stats.inProgress ?? 0,
          completed: data.stats.completed ?? 0,
        });
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to load tasks. Please try again.';
      setFetchError(message);
    } finally {
      setLoadingTasks(false);
    }
  }, [debouncedSearch, priorityFilter, sortBy, effectiveApiStatus]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleSelectTab = useCallback(
    (tabId) => {
      setActiveTab(tabId);
      if (tabId !== 'my-tasks' && statusFilter === 'Completed') {
        setStatusFilter('all');
      }
    },
    [statusFilter]
  );

  const visibleTasks = useMemo(() => {
    return tasks.filter((task) => {
      const dueDate = normalizeDateString(task.due_date);

      if (activeTab === 'completed') {
        return task.status === 'Completed';
      }
      if (activeTab === 'today') {
        return task.status !== 'Completed' && dueDate === localToday;
      }
      if (activeTab === 'upcoming') {
        return (
          task.status !== 'Completed' && Boolean(dueDate) && dueDate > localToday
        );
      }
      if (statusFilter === 'Completed') {
        return task.status === 'Completed';
      }
      return task.status !== 'Completed';
    });
  }, [tasks, activeTab, localToday, statusFilter]);

  const dateCounts = useMemo(() => {
    if (
      debouncedSearch ||
      priorityFilter !== 'all' ||
      statusFilter !== 'all' ||
      activeTab === 'completed'
    ) {
      return { today: undefined, upcoming: undefined };
    }
    let today = 0;
    let upcoming = 0;
    for (const t of tasks) {
      if (t.status === 'Completed') continue;
      const d = normalizeDateString(t.due_date);
      if (d === localToday) today += 1;
      else if (d && d > localToday) upcoming += 1;
    }
    return { today, upcoming };
  }, [tasks, debouncedSearch, priorityFilter, statusFilter, activeTab, localToday]);

  const handleOpenAddModal = useCallback(() => {
    setTaskModalState({
      isOpen: true,
      mode: 'add',
      task: null,
    });
  }, []);

  const handleOpenEditModal = useCallback((task) => {
    setTaskModalState({
      isOpen: true,
      mode: 'edit',
      task,
    });
  }, []);

  const handleCloseTaskModal = useCallback(() => {
    setTaskModalState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleSaveTask = useCallback(
    async (payload) => {
      if (taskModalState.mode === 'edit' && taskModalState.task) {
        await api.put(`/tasks/${taskModalState.task.id}`, payload);
        setToast({ message: 'Task updated successfully.' });
      } else {
        await api.post('/tasks', payload);
        setToast({ message: 'Task created successfully.' });
      }
      handleCloseTaskModal();
      await fetchTasks();
    },
    [taskModalState, handleCloseTaskModal, fetchTasks]
  );

  const handleStatusChange = useCallback(async (task, nextStatus) => {
    if (task.status === nextStatus) return;
    const previousStatus = task.status;

    // Optimistic update for instant UI feedback without an extra GET round-trip
    setBusyTaskId(task.id);
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );
    setStats((prev) => applyStatsDelta(prev, previousStatus, nextStatus));

    try {
      const { data } = await api.patch(`/tasks/${task.id}/status`, {
        status: nextStatus,
      });
      if (data.task) {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? data.task : t))
        );
      }

      if (nextStatus === 'Completed') {
        setToast({
          message: `"${task.title}" completed.`,
          onUndo: () => {
            handleStatusChange({ ...task, status: 'Completed' }, previousStatus);
          },
        });
      } else if (previousStatus === 'Completed') {
        setToast({
          message: `"${task.title}" reopened as ${nextStatus}.`,
        });
      }
    } catch {
      // Revert optimistic update on failure
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, status: previousStatus } : t
        )
      );
      setStats((prev) => applyStatsDelta(prev, nextStatus, previousStatus));
      setToast({
        message: 'Unable to update task status.',
        variant: 'error',
      });
    } finally {
      setBusyTaskId(null);
    }
  }, []);

  const handleToggleComplete = useCallback(
    (task) => {
      const nextStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
      handleStatusChange(task, nextStatus);
    },
    [handleStatusChange]
  );

  const handleRequestDelete = useCallback((task) => {
    setDeleteTarget(task);
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await api.delete(`/tasks/${target.id}`);
      setTasks((prev) => prev.filter((t) => t.id !== target.id));
      setStats((prev) => applyStatsDelta(prev, target.status, null));
      setDeleteTarget(null);
      setToast({ message: `"${target.title}" deleted.` });
    } catch {
      setToast({
        message: 'Unable to delete task. Please try again.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleClearFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
  }, []);

  const handleStatClick = (target) => {
    if (target === 'completed') {
      setActiveTab('completed');
      setStatusFilter('all');
    } else if (target === 'pending') {
      setActiveTab('my-tasks');
      setStatusFilter('Pending');
    } else if (target === 'inProgress') {
      setActiveTab('my-tasks');
      setStatusFilter('In Progress');
    } else {
      setActiveTab('my-tasks');
      setStatusFilter('all');
    }
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    priorityFilter !== 'all' ||
    (activeTab !== 'completed' && statusFilter !== 'all');

  const emptyState = getEmptyStateContent(activeTab, hasActiveFilters);
  const EmptyIcon = emptyState.icon;
  const activeTabMeta = TAB_META[activeTab] || TAB_META['my-tasks'];

  const tabCounts = {
    'my-tasks': stats.pending + stats.inProgress,
    today: dateCounts.today,
    upcoming: dateCounts.upcoming,
    completed: stats.completed,
  };

  return (
    <DashboardLayout
      user={user}
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      tabCounts={tabCounts}
      stats={stats}
      onOpenAddModal={handleOpenAddModal}
      onLogout={logout}
    >
      <header className="page-header">
        <div>
          <div className="welcome-date-pill">
            <Calendar size={14} />
            <span>{formattedHeaderDate}</span>
          </div>
          <h1 className="welcome-title">
            Welcome back, {user?.name || 'there'}
          </h1>
        </div>

        <button
          type="button"
          className="btn btn-primary desktop-add-btn"
          onClick={handleOpenAddModal}
        >
          <Plus size={18} />
          Add Task
        </button>
      </header>

      <section className="stats-grid" aria-label="Task summary statistics">
        <button
          type="button"
          className={`stat-card${
            activeTab === 'my-tasks' && statusFilter === 'all' ? ' selected' : ''
          }`}
          onClick={() => handleStatClick('total')}
        >
          <div>
            <div className="stat-label">Total Tasks</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-icon total">
            <Layers size={20} />
          </div>
        </button>

        <button
          type="button"
          className={`stat-card${
            activeTab === 'my-tasks' && statusFilter === 'Pending'
              ? ' selected'
              : ''
          }`}
          onClick={() => handleStatClick('pending')}
        >
          <div>
            <div className="stat-label">Pending Tasks</div>
            <div className="stat-value">{stats.pending}</div>
          </div>
          <div className="stat-icon pending">
            <ListTodo size={20} />
          </div>
        </button>

        <button
          type="button"
          className={`stat-card${
            activeTab === 'my-tasks' && statusFilter === 'In Progress'
              ? ' selected'
              : ''
          }`}
          onClick={() => handleStatClick('inProgress')}
        >
          <div>
            <div className="stat-label">In Progress Tasks</div>
            <div className="stat-value">{stats.inProgress}</div>
          </div>
          <div className="stat-icon progress">
            <Clock size={20} />
          </div>
        </button>

        <button
          type="button"
          className={`stat-card${activeTab === 'completed' ? ' selected' : ''}`}
          onClick={() => handleStatClick('completed')}
        >
          <div>
            <div className="stat-label">Completed Tasks</div>
            <div className="stat-value">{stats.completed}</div>
          </div>
          <div className="stat-icon completed">
            <CheckCircle2 size={20} />
          </div>
        </button>
      </section>

      <section className="tasks-panel" aria-label="Tasks list">
        <div className="panel-header">
          <div className="panel-title-row">
            <div>
              <h2 className="panel-title">
                <span>{activeTabMeta.label}</span>
                <span className="panel-count">{visibleTasks.length}</span>
              </h2>
              <p className="panel-subtitle">{activeTabMeta.subtitle}</p>
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                className="btn-reset-filters"
                onClick={handleClearFilters}
              >
                <RotateCcw size={13} />
                Reset filters
              </button>
            ) : null}
          </div>

          <div className="toolbar">
            <div className="search-box">
              <Search size={16} className="search-icon" />
              <input
                ref={searchInputRef}
                type="text"
                className="search-input"
                placeholder="Search tasks by title..."
                aria-label="Search tasks by title"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchInput ? (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                  }}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              ) : (
                <kbd className="search-kbd" aria-hidden="true">
                  /
                </kbd>
              )}
            </div>

            <select
              className="toolbar-select"
              aria-label="Filter by status"
              value={activeTab === 'completed' ? 'Completed' : statusFilter}
              disabled={activeTab === 'completed'}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {activeTab === 'completed' ? (
                <option value="Completed">Status: Completed</option>
              ) : (
                <>
                  <option value="all">All Active Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  {activeTab === 'my-tasks' ? (
                    <option value="Completed">Completed</option>
                  ) : null}
                </>
              )}
            </select>

            <select
              className="toolbar-select"
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="all">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>

            <select
              className="toolbar-select"
              aria-label="Sort tasks"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="due_date_asc">Due Date (Earliest)</option>
              <option value="due_date_desc">Due Date (Latest)</option>
              <option value="created_desc">Newest Created</option>
              <option value="priority_desc">Priority (High to Low)</option>
            </select>
          </div>
        </div>

        {fetchError ? (
          <div className="panel-alert-wrap">
            <div className="alert-error panel-alert">
              <span>{fetchError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={fetchTasks}
              >
                Retry
              </button>
            </div>
          </div>
        ) : null}

        {loadingTasks ? (
          <div className="list-loading" aria-busy="true">
            <div className="spinner" />
            <span>Loading your tasks...</span>
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <EmptyIcon size={26} />
            </div>
            <h3 className="empty-title">{emptyState.title}</h3>
            <p className="empty-text">{emptyState.text}</p>
            {emptyState.showClear ? (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ marginTop: 8 }}
                onClick={handleClearFilters}
              >
                Clear filters
              </button>
            ) : activeTab !== 'completed' ? (
              <button
                type="button"
                className="btn btn-soft"
                style={{ marginTop: 8 }}
                onClick={handleOpenAddModal}
              >
                <Plus size={16} />
                Add Task
              </button>
            ) : null}
          </div>
        ) : (
          <div className="task-list">
            {visibleTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                busy={busyTaskId === task.id}
                onToggleComplete={handleToggleComplete}
                onStatusChange={handleStatusChange}
                onEdit={handleOpenEditModal}
                onDelete={handleRequestDelete}
              />
            ))}
          </div>
        )}
      </section>

      <TaskModal
        isOpen={taskModalState.isOpen}
        mode={taskModalState.mode}
        initialTask={taskModalState.task}
        defaultDueDate={activeTab === 'today' ? localToday : ''}
        onClose={handleCloseTaskModal}
        onSave={handleSaveTask}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        task={deleteTarget}
        deleting={deleting}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardLayout>
  );
}
