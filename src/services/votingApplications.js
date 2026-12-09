export function areVotingApplicationsOpen(voting, now = Date.now()) {
  const deadline = Date.parse(voting?.applicationEndsAt || '');
  return (
    voting?.status === 'application_open' &&
    Number.isFinite(deadline) &&
    deadline > now
  );
}
