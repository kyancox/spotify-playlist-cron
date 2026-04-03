import { getMasterState, getRunLogs, getRemovedEntries } from "@/lib/data";
import { AppShell } from "@/components/app-shell";

export default async function Home() {
  const masterState = getMasterState();
  const runLogs = getRunLogs();
  const removedEntries = getRemovedEntries();

  return (
    <AppShell
      masterState={masterState}
      runLogs={runLogs}
      removedEntries={removedEntries}
    />
  );
}
