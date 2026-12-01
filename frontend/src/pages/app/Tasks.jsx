import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHousehold } from '../../context/HouseholdContext';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader,
  AppButton,
  TaskCard,
  EmptyState,
} from '../../components/shared/SharedComponents';
import SpinWheel from '../../components/SpinWheel/SpinWheel';
import { parseTaskDueDate } from '../../data/taskDates';
import { useCurrentDay } from '../../hooks/useCurrentDay';
import { apiFetch } from '../../services/api';
import './Tasks.css';

const EMPTY_DESCRIPTIONS = {
  Today: 'No tasks due today. Enjoy your free time!',
  Upcoming: 'No upcoming tasks scheduled.',
  Overdue: 'No overdue tasks.',
  Completed: 'Complete some tasks to see them here.',
};

function normalizeTask(task) {
  return {
    ...task,
    due_date: task.dueDate,
    status: (task.status || 'pending').toLowerCase(),
    assigned_user_id: task.assignedUserId,
  };
}

export default function Tasks() {
  const navigate = useNavigate();
  const { getMemberById, members } = useHousehold();
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [activeTab, setActiveTab] = useState('Today');
  const [showSpinWheel, setShowSpinWheel] = useState(false);
  const [taskToReassign, setTaskToReassign] = useState(null);


  useEffect(() => {
    apiFetch('http://localhost:8081/api/tasks')
      .then(res => res.json())
      .then(data => setTasks(data.map(normalizeTask)))
      .catch(err => console.error("Failed to fetch tasks", err));
  }, []);

  const today = useCurrentDay();
  const tasksByTab = { Today: [], Upcoming: [], Overdue: [], Completed: [] };
  for (const task of tasks) {
    if (task.status === 'completed') {
      tasksByTab.Completed.push(task);
    } else if (task.status === 'pending') {
      const dueDay = parseTaskDueDate(task.due_date)?.getTime();
      if (dueDay === today) tasksByTab.Today.push(task);
      else if (dueDay < today) tasksByTab.Overdue.push(task);
      else tasksByTab.Upcoming.push(task);
    }
  }
  const filteredTasks = tasksByTab[activeTab];

  const toggleTask = (id) => {
    const taskToUpdate = tasks.find(t => t.id === id);
    if (!taskToUpdate) return;

    if (Number(taskToUpdate.assigned_user_id) !== Number(user?.id)) return;

    apiFetch(`http://localhost:8081/api/tasks/${id}/complete`, { method: 'POST' })
    .then(res => {
      if (!res.ok) throw new Error(`Task update failed (${res.status})`);
      return res.json();
    })
    .then(updatedTask => {
      setTasks((prev) =>
        prev.map((task) => task.id === id ? { ...task, ...normalizeTask(updatedTask) } : task)
      );
    })
    .catch(err => console.error("Failed to update task", err));
  };

  const reassignTask = (task, newAssignee) => {
    apiFetch(`http://localhost:8081/api/tasks/${task.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...task,
        assignedUserId: newAssignee.id,
        dueDate: task.due_date,
        status: task.status
      })
    })
    .then(res => res.json())
    .then(updatedTask => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? {
            ...t,
            ...updatedTask,
            assigned_user_id: updatedTask.assignedUserId
          } : t
        )
      );
    })
    .catch(err => console.error("Failed to reassign task", err));
  };

  const handleSpinWheelSelect = (member) => {
    if (taskToReassign) {
      reassignTask(taskToReassign, member);
      setTaskToReassign(null);
    }
    setShowSpinWheel(false);
  };

  return (
    <div className="tasks-page page-fade">
      <PageHeader
        title="Tasks"
        subtitle="Household chores & responsibilities"
        action={
          <div style={{ display: 'flex', gap: '10px' }}>
            <AppButton
              variant="ghost"
              size="md"
              onClick={() => setShowSpinWheel(true)}
              disabled={members.length === 0}
              title="Randomly reassign all tasks"
            >
              🎰 Reassign All
            </AppButton>
            <AppButton
              variant="primary"
              size="md"
              onClick={() => navigate('/tasks/new')}
              icon="+"
            >
              Add task
            </AppButton>
          </div>
        }
      />

      {/* Tab bar */}
      <div className="filter-tabs" style={{ marginBottom: '1.25rem' }}>
        {Object.entries(tasksByTab).map(([tab, tabTasks]) => {
          const count = tabTasks.length;
          return (
            <button
              key={tab}
              className={`filter-tab${activeTab === tab ? ' active' : ''}`}
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
              {count > 0 && (
                <span className="tab-badge">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Task list */}
      <div className="tasks-list">
        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={activeTab === 'Completed' ? '📋' : '✅'}
            title={activeTab === 'Completed' ? 'No completed tasks yet' : 'All clear!'}
            description={EMPTY_DESCRIPTIONS[activeTab]}
            action={
              activeTab !== 'Completed' && (
                <AppButton
                  variant="ghost"
                  size="md"
                  onClick={() => navigate('/tasks/new')}
                  icon="+"
                >
                  Add a task
                </AppButton>
              )
            }
          />
        ) : (
          filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              today={today}
              assignee={getMemberById(task.assigned_user_id)}
              canComplete={Number(task.assigned_user_id) === Number(user?.id)}
              canEdit={task.createdById == null || Number(task.createdById) === Number(user?.id)}
              onComplete={toggleTask}
              onEdit={(task) => navigate(`/tasks/${task.id}/edit`)}
              onReassign={(task) => {
                setTaskToReassign(task);
                setShowSpinWheel(true);
              }}
            />
          ))
        )}
      </div>

      {showSpinWheel && (
        <SpinWheel
          members={members}
          onClose={() => {
            setShowSpinWheel(false);
            setTaskToReassign(null);
          }}
          onSelect={handleSpinWheelSelect}
        />
      )}
    </div>
  );
}
