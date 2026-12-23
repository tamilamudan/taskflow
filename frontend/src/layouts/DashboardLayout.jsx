import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ListTodo,
  LogOut,
  Menu,
  Plus,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'my-tasks', label: 'My Tasks', icon: ListTodo },
  { id: 'today', label: 'Today', icon: CalendarDays },
  { id: 'upcoming', label: 'Upcoming', icon: CalendarClock },
  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
];

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardLayout({
  user,
  activeTab,
  onSelectTab,
  tabCounts = {},
  stats = { total: 0, completed: 0 },
  onOpenAddModal,
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (tabId) => {
    onSelectTab(tabId);
    setMobileOpen(false);
  };

  const completionPct =
    stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  return (
    <div className="dashboard-shell">
      <div
        className={`sidebar-backdrop${mobileOpen ? ' open' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`sidebar${mobileOpen ? ' open' : ''}`}
        aria-label="Primary task navigation"
      >
        <div className="sidebar-top">
          <div className="sidebar-header">
            <div className="brand-lockup">
              <div className="brand-mark">
                <CheckSquare size={20} strokeWidth={2.4} />
              </div>
              <div>
                <span className="brand-name">TaskFlow</span>
                <span className="brand-tag">Workspace</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-icon sidebar-close-btn"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={20} />
            </button>
          </div>

          {onOpenAddModal ? (
            <button
              type="button"
              className="sidebar-create-btn"
              onClick={() => {
                setMobileOpen(false);
                onOpenAddModal();
              }}
            >
              <Plus size={19} strokeWidth={2.4} />
              <span>Create Task</span>
            </button>
          ) : null}

          <nav className="sidebar-nav" aria-label="Task views">
            <div className="sidebar-section-label">Views</div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const count = tabCounts[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item${isActive ? ' active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleNavClick(item.id)}
                >
                  <span className="nav-item-left">
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </span>
                  {typeof count === 'number' ? (
                    <span className="nav-badge">{count}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-progress-card">
            <div className="progress-card-header">
              <span>Completion Rate</span>
              <strong>{completionPct}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Overall task completion progress"
            >
              <div
                className="progress-fill"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <p className="progress-caption">
              {stats.completed} of {stats.total} tasks completed
            </p>
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="user-pill">
            <div className="user-avatar">{getInitials(user?.name)}</div>
            <div className="user-meta">
              <div className="user-name">{user?.name || 'User'}</div>
              <div className="user-email">{user?.email || ''}</div>
            </div>
          </div>

          <button type="button" className="logout-btn" onClick={onLogout}>
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="mobile-topbar">
          <div className="mobile-topbar-left">
            <button
              type="button"
              className="btn-icon"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>
            <div className="brand-lockup">
              <div className="brand-mark brand-mark-sm">
                <CheckSquare size={16} strokeWidth={2.4} />
              </div>
              <span className="brand-name brand-name-sm">TaskFlow</span>
            </div>
          </div>

          {onOpenAddModal ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenAddModal}
            >
              <Plus size={16} />
              <span>Add Task</span>
            </button>
          ) : null}
        </header>

        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
