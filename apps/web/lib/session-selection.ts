export function requestedSessionId(sessions: readonly { id: string }[], search: string) {
  const requested = new URLSearchParams(search).get('session');
  return sessions.find((session) => session.id === requested)?.id;
}
