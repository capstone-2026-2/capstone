export function isPromptSubmit(event: { key: string; shiftKey: boolean; isComposing: boolean }) {
  return event.key === 'Enter' && !event.shiftKey && !event.isComposing;
}
