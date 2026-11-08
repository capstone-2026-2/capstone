export interface ContainerDiagnostic {
  id: string;
  sessionId: string;
  phase: string;
  tool: string | null;
  updatedAt: string;
  error: string | null;
  bootOutput: string;
}

const containers = new Map<string, ContainerDiagnostic>();
export function containerDiagnostics() {
  return [...containers.values()].map((row) => ({ ...row }));
}
export function updateContainer(row: ContainerDiagnostic) {
  containers.set(row.id, { ...row, updatedAt: new Date().toISOString() });
  if (containers.size > 50) {
    const old = [...containers.values()].find((item) => item.phase === 'disposed');
    if (old) containers.delete(old.id);
  }
}
