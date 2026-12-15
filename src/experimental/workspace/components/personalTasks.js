export const personalTaskColumns = [
  { id: 'open', label: 'Offen' },
  { id: 'in_progress', label: 'In Arbeit' },
  { id: 'done', label: 'Erledigt' },
];

const personalTaskStatuses = new Set(personalTaskColumns.map(({ id }) => id));

export function normalizePersonalTasks(tasks) {
  if (!Array.isArray(tasks)) return [];

  return tasks.map((task) => {
    const { completed, ...normalizedTask } = task;
    return {
      ...normalizedTask,
      status: personalTaskStatuses.has(task.status)
        ? task.status
        : completed ? 'done' : 'open',
    };
  });
}

export function movePersonalTask(tasks, taskId, status) {
  if (!personalTaskStatuses.has(status)) return tasks;

  return tasks.map((task) => (
    String(task.id) === String(taskId)
      ? { ...task, status }
      : task
  ));
}
