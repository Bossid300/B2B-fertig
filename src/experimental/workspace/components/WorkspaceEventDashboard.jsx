import { useState } from 'react';
import { ClipboardCheck, Clock, Plus, Ticket, Trash2, Users, Vote, X } from 'lucide-react';
import { checklistGroups, getChecklist } from '../tabs/checklistItems.js';
import { categorizeEvents } from '../tabs/eventCategories.js';
import { hasReservationCapacity } from '../../../utils/reservationCapacity.js';
import { movePersonalTask, normalizePersonalTasks, personalTaskColumns } from './personalTasks.js';

function progress(done, total) {
  return total > 0 ? Math.round((done / total) * 100) : null;
}

function votingStatus(event, ownsEvent, invitations, invitationError) {
  if ((event.event_type || event.type) !== 'voting') {
    return { value: '—', detail: 'Kein Voting aktiv' };
  }
  if (!ownsEvent) return { value: '—', detail: 'Nur für Veranstalter verfügbar' };

  if (event.status === 'draft') {
    if (invitationError) return { value: '—', detail: 'Einladungen konnten nicht geladen werden' };
    if (invitations === null) return { value: '—', detail: 'Einladungen werden geladen …' };
    return { value: invitations.length, detail: 'Einladungen' };
  }
  if (event.status === 'application_open' || event.status === 'voting_live') {
    const isApplication = event.status === 'application_open';
    const count = isApplication ? event.applicantCount : event.totalVoteCount;
    const label = isApplication ? 'Bewerbungen' : 'Stimmen';
    return Number.isInteger(count) && count >= 0
      ? { value: count, detail: label }
      : { value: '—', detail: `${label} nicht verfügbar` };
  }
  if (event.status === 'finished') {
    if (!('winnerCandidateId' in event)) return { value: '—', detail: 'Gewinnerdaten nicht verfügbar' };
    const hasWinner = event.winnerCandidateId != null && String(event.winnerCandidateId).trim() !== '';
    return {
      value: hasWinner ? 1 : 0,
      detail: hasWinner && event.winnerName ? `Gewinner: ${event.winnerName}` : 'Gewinner',
    };
  }
  return { value: '—', detail: 'Voting-Phase nicht verfügbar' };
}

export default function WorkspaceEventDashboard({
  event, events = [], ownsEvent, requests, reservations, reservationError, invitations, invitationError,
  onPersonalTasksChange,
}) {
  const isVoting = (event.event_type || event.type) === 'voting';
  const [personalTasks, setPersonalTasks] = useState(() => (
    normalizePersonalTasks(event.personalTasks)
  ));
  const [newPersonalTask, setNewPersonalTask] = useState('');
  const [isAddingPersonalTask, setIsAddingPersonalTask] = useState(false);
  const [savingPersonalTasks, setSavingPersonalTasks] = useState(false);
  const [personalTasksError, setPersonalTasksError] = useState('');
  const [dropColumn, setDropColumn] = useState(null);
  const crewIds = new Set((event.crewIds || []).map(String));
  const openRequests = requests.filter((request) =>
    String(request.eventId) === String(event.id) &&
    ['pending', 'counter_offer'].includes(request.status) &&
    !crewIds.has(String(request.requestedProfileId))
  ).length;
  const itemIds = new Set(checklistGroups.flatMap((group) => group.items.map(([id]) => id)));
  const checklist = getChecklist(event.checklist).filter((item) => itemIds.has(item.id));
  const checked = checklist.filter((item) => item.checked).length;
  const capacity = event.promotionData?.ticketCapacity;
  const tickets = reservations?.reduce((total, reservation) =>
    ['RESERVED', 'PAID', 'CHECKED_IN', 'CHECKED_OUT'].includes(reservation.status)
      ? total + Number(reservation.quantity) : total, 0);
  const responses = invitations?.filter((invitation) =>
    ['accepted', 'declined'].includes(invitation.status)).length;
  const voting = votingStatus(event, ownsEvent, invitations, invitationError);
  const timelineCount = Array.isArray(event.timeline) ? event.timeline.length : 0;
  const eventCategories = categorizeEvents(events);
  const uncategorizedEvents = events.length - Object.values(eventCategories).reduce((total, items) => total + items.length, 0);
  const canEditPersonalTasks = ownsEvent && !isVoting;
  const cards = [
    {
      id: 'crew', label: 'Crew', Icon: Users, percent: null,
      detail: `${crewIds.size} besetzt · Sollzahl nicht festgelegt`,
    },
    {
      id: 'checklist', label: 'Checkliste', Icon: ClipboardCheck,
      percent: ownsEvent ? progress(checked, checklist.length) : null,
      detail: ownsEvent ? `${checked} von ${checklist.length} erledigt` : 'Nur für Veranstalter verfügbar',
    },
    {
      id: 'reservations', label: 'Tickets', Icon: Ticket,
      percent: ownsEvent && !isVoting && !reservationError && reservations !== null && hasReservationCapacity(capacity)
        ? progress(tickets, Number(capacity)) : null,
      detail: isVoting ? 'Für dieses Voting nicht verfügbar'
        : !ownsEvent ? 'Nur für Veranstalter verfügbar'
          : reservationError ? 'Reservierungen konnten nicht geladen werden'
            : !hasReservationCapacity(capacity) ? 'Kein gültiges Kontingent festgelegt'
              : reservations === null ? 'Reservierungen werden geladen …'
                : `${tickets} von ${capacity} reserviert`,
    },
    {
      id: 'voting', label: 'Voting', Icon: Vote, percent: null, ...voting,
    },
    {
      id: 'timeline', label: 'Tagesablauf', Icon: Clock, percent: null,
      value: isVoting ? '—' : timelineCount,
      detail: isVoting ? 'Für dieses Voting nicht verfügbar'
        : `${timelineCount} Programmpunkt${timelineCount === 1 ? '' : 'e'}`,
    },
  ];
  const tasks = [];
  if (ownsEvent) {
    const remaining = checklist.length - checked;
    tasks.push(remaining > 0
      ? { text: `${remaining} Checklistenpunkt${remaining === 1 ? '' : 'e'} offen`, status: 'pending' }
      : { text: 'Checkliste vollständig erledigt', status: 'complete' });
    tasks.push({ text: 'Promotion: Veröffentlichungsstatus nicht verfügbar', status: 'neutral' });
  }
  if (openRequests > 0) tasks.push({ text: `${openRequests} Crew-Anfrage${openRequests === 1 ? '' : 'n'} offen`, status: 'pending' });
  if (ownsEvent && !isVoting && hasReservationCapacity(capacity)) {
    if (reservationError) {
      tasks.push({ text: 'Ticketreservierungen konnten nicht geladen werden', status: 'pending' });
    } else if (reservations === null) {
      tasks.push({ text: 'Ticketreservierungen werden geladen …', status: 'info' });
    } else {
      tasks.push({ text: `${tickets} Ticket${tickets === 1 ? '' : 's'} reserviert`, status: 'info' });
    }
  }
  if (ownsEvent && isVoting && event.status === 'draft') tasks.push({ text: 'Voting veröffentlichen', status: 'pending' });
  if (ownsEvent && isVoting && ['draft', 'application_open'].includes(event.status) && invitations?.length > responses) {
    const pending = invitations.length - responses;
    tasks.push({ text: `${pending} Voting-Einladung${pending === 1 ? '' : 'en'} offen`, status: 'pending' });
  }

  const savePersonalTasks = async (nextTasks) => {
    const previousTasks = personalTasks;
    setPersonalTasks(nextTasks);
    setSavingPersonalTasks(true);
    setPersonalTasksError('');
    try {
      if (typeof onPersonalTasksChange !== 'function') {
        throw new Error('Persönliche Aufgaben können derzeit nicht gespeichert werden.');
      }
      await onPersonalTasksChange(nextTasks);
      return true;
    } catch (error) {
      console.error('Persönliche Aufgaben konnten nicht gespeichert werden:', error);
      setPersonalTasks(previousTasks);
      setPersonalTasksError(error.message || 'Persönliche Aufgaben konnten nicht gespeichert werden.');
      return false;
    } finally {
      setSavingPersonalTasks(false);
    }
  };

  const handlePersonalTaskAdd = async (submitEvent) => {
    submitEvent?.preventDefault();
    const text = newPersonalTask.trim();
    if (!text) return;
    let id = Date.now();
    while (personalTasks.some((task) => String(task.id) === String(id))) id += 1;
    const added = await savePersonalTasks([
      ...personalTasks,
      { id, text, status: 'open' },
    ]);
    if (added) {
      setNewPersonalTask('');
      setIsAddingPersonalTask(false);
    }
  };

  const handlePersonalTaskDrop = (dropEvent, status) => {
    dropEvent.preventDefault();
    setDropColumn(null);
    if (savingPersonalTasks) return;

    try {
      const payload = JSON.parse(dropEvent.dataTransfer.getData('application/x-gigsda-workspace'));
      if (
        payload?.type !== 'personal-task'
        || String(payload.eventId) !== String(event.id)
        || !personalTasks.some((task) => String(task.id) === String(payload.taskId))
      ) return;

      const updatedTasks = movePersonalTask(personalTasks, payload.taskId, status);
      if (updatedTasks !== personalTasks) savePersonalTasks(updatedTasks);
    } catch (error) {
      console.error('Persönliche Aufgabe konnte nicht verschoben werden:', error);
      setPersonalTasksError('Die Aufgabe konnte nicht verschoben werden.');
    }
  };

  return (
    <section className="workspace-dashboard" aria-labelledby="workspace-dashboard-title">
      <header className="workspace-dashboard__header">
        <span>EVENT-ÜBERSICHT</span>
        <h2 id="workspace-dashboard-title">Dein Event auf einen Blick</h2>
        <p>Ziehe Inhalte auf die Arbeitsfläche, um loszulegen.</p>
      </header>
      <div className="workspace-dashboard__cards">
        {cards.map(({ id, label, Icon, percent, detail, value }) => (
          <article className="workspace-dashboard__card" data-workspace-section={id} key={id}>
            <h3><Icon size={16} aria-hidden="true" />{label}</h3>
            <div className="workspace-dashboard__ring" style={{ '--progress': `${Math.min(percent ?? 0, 100)}%` }}>
              <span>{value ?? (percent === null ? '—' : `${percent}%`)}</span>
            </div>
            <p>{detail}</p>
          </article>
        ))}
      </div>
      <section className="workspace-dashboard__tasks" aria-labelledby="workspace-dashboard-tasks">
        <h3 id="workspace-dashboard-tasks">Nächste Aufgaben</h3>
        {tasks.length ? <ul>{tasks.map((task) => (
          <li key={task.text} className={`workspace-dashboard__task--${task.status}`}>
            <span className="workspace-dashboard__task-dot" aria-hidden="true" />
            {task.text}
          </li>
        ))}</ul>
          : <p>Aktuell keine offenen Aufgaben aus den verfügbaren Daten.</p>}
        {canEditPersonalTasks && (
          <div className="workspace-dashboard__personal">
            {personalTasks.length > 0 && (
              <div className="workspace-dashboard__board" aria-label="Persönliche Aufgaben">
                {personalTaskColumns.map(({ id: status, label }) => {
                  const columnTasks = personalTasks.filter((task) => task.status === status);
                  return (
                    <section
                      key={status}
                      className={`workspace-dashboard__column workspace-dashboard__column--${status}${dropColumn === status ? ' is-drop-target' : ''}`}
                      aria-label={label}
                      onDragOver={(dragEvent) => {
                        if (!Array.from(dragEvent.dataTransfer.types).includes('application/x-gigsda-personal-task')) return;
                        dragEvent.preventDefault();
                        dragEvent.dataTransfer.dropEffect = 'move';
                        setDropColumn(status);
                      }}
                      onDragLeave={(dragEvent) => {
                        if (!dragEvent.currentTarget.contains(dragEvent.relatedTarget)) setDropColumn(null);
                      }}
                      onDrop={(dropEvent) => handlePersonalTaskDrop(dropEvent, status)}
                    >
                      <h4>{label}<span>{columnTasks.length}</span></h4>
                      <div className="workspace-dashboard__column-cards">
                        {columnTasks.map((task) => (
                          <article
                            key={task.id}
                            className="workspace-dashboard__task-card"
                            draggable={!savingPersonalTasks}
                            onDragStart={(dragEvent) => {
                              dragEvent.dataTransfer.effectAllowed = 'move';
                              dragEvent.dataTransfer.setData('application/x-gigsda-workspace', JSON.stringify({
                                type: 'personal-task',
                                eventId: event.id,
                                taskId: task.id,
                              }));
                              dragEvent.dataTransfer.setData('application/x-gigsda-personal-task', String(task.id));
                            }}
                            onDragEnd={() => setDropColumn(null)}
                          >
                            <span>{task.text}</span>
                            <button
                              type="button"
                              aria-label={`Aufgabe löschen: ${task.text}`}
                              title="Aufgabe löschen"
                              disabled={savingPersonalTasks}
                              onClick={() => savePersonalTasks(personalTasks.filter((current) => (
                                String(current.id) !== String(task.id)
                              )))}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </article>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
            {isAddingPersonalTask ? (
              <div className="workspace-dashboard__personal-form">
                <input
                  type="text"
                  value={newPersonalTask}
                  onChange={(changeEvent) => setNewPersonalTask(changeEvent.target.value)}
                  placeholder="Aufgabe eingeben"
                  aria-label="Neue persönliche Aufgabe"
                  disabled={savingPersonalTasks}
                  autoFocus
                  onKeyDown={(keyEvent) => {
                    if (keyEvent.key === 'Enter') handlePersonalTaskAdd(keyEvent);
                    if (keyEvent.key === 'Escape') {
                      setIsAddingPersonalTask(false);
                      setNewPersonalTask('');
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!newPersonalTask.trim() || savingPersonalTasks}
                  onClick={() => handlePersonalTaskAdd()}
                >
                  <Plus size={14} aria-hidden="true" />
                  Hinzufügen
                </button>
                <button
                  type="button"
                  className="workspace-dashboard__personal-cancel"
                  aria-label="Hinzufügen abbrechen"
                  disabled={savingPersonalTasks}
                  onClick={() => {
                    setIsAddingPersonalTask(false);
                    setNewPersonalTask('');
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="workspace-dashboard__personal-add"
                disabled={savingPersonalTasks}
                onClick={() => setIsAddingPersonalTask(true)}
                aria-label="Aufgabe hinzufügen"
                title="Aufgabe hinzufügen"
              >
                <Plus size={14} aria-hidden="true" />
                {personalTasks.length === 0 ? 'Aufgabe hinzufügen' : 'Aufgabe'}
              </button>
            )}
            {personalTasksError && (
              <p className="workspace-dashboard__personal-error" role="alert">{personalTasksError}</p>
            )}
          </div>
        )}
        <div className="workspace-dashboard__events">
          <h3>Meine Events</h3>
          <dl>
            <div><dt>Gesamt</dt><dd>{events.length}</dd></div>
            {Object.entries(eventCategories).map(([category, items]) => (
              <div key={category}><dt>{category}</dt><dd>{items.length}</dd></div>
            ))}
            {uncategorizedEvents > 0 && (
              <div><dt>Ungültiges Datum</dt><dd>{uncategorizedEvents}</dd></div>
            )}
          </dl>
        </div>
      </section>
    </section>
  );
}
