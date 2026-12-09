import { dateKey, parseEventDate } from '../../calendarDates.js';

export function suggestedDeadline(eventDate, daysBefore, time, now) {
  const date = parseEventDate(eventDate);
  if (!date || dateKey(date) !== eventDate) return '';

  date.setDate(date.getDate() - daysBefore);
  const [hours, minutes] = time.split(':').map(Number);
  date.setHours(hours, minutes, 0, 0);

  return date > now ? dateKey(date) : '';
}

export function updateVotingDates(current, field, value, edited, now) {
  const next = { ...current, [field]: value };

  if (field === 'eventDate' && value !== current.eventDate) {
    const deadlines = [
      ['applicationEndsAtDate', 'applicationEndsAtTime', 10],
      ['votingEndsAtDate', 'votingEndsAtTime', 3],
    ];

    for (const [dateField, timeField, daysBefore] of deadlines) {
      if (edited[dateField]) continue;
      const time = edited[timeField] ? next[timeField] : '20:00';
      next[dateField] = suggestedDeadline(value, daysBefore, time || '20:00', now);
      if (!edited[timeField]) next[timeField] = next[dateField] ? '20:00' : '';
    }
  }

  if (value && field === 'applicationEndsAtDate' &&
      !edited.applicationEndsAtTime && !next.applicationEndsAtTime) {
    next.applicationEndsAtTime = '20:00';
  }
  if (value && field === 'votingEndsAtDate' &&
      !edited.votingEndsAtTime && !next.votingEndsAtTime) {
    next.votingEndsAtTime = '20:00';
  }

  return next;
}
