import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { Stepper } from '@/components/Stepper';
import {
  clearAll,
  exportAll,
  getSettings,
  importAll,
  updateSettings,
} from '@/db/repo';
import { exportPayloadSchema } from '@/db/schema';

export function Settings() {
  const settings = useLiveQuery(() => getSettings(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<{
    payload: import('@/db/repo').ExportPayload;
    summary: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState<0 | 1 | 2>(0);

  const handleExport = async () => {
    const payload = await exportAll();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const filename = `workouts-${format(new Date(), 'yyyy-MM-dd')}.json`;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    await updateSettings({ lastExportAt: new Date().toISOString() });
  };

  const handleImportFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const result = exportPayloadSchema.safeParse(json);
      if (!result.success) {
        setError('That file does not look like a workouts export.');
        return;
      }
      const payload = result.data;
      const summary = `${payload.exercises.length} exercises, ${payload.routines.length} routines, ${payload.workouts.length} workouts, ${payload.workoutSets.length} sets`;
      setPendingImport({ payload, summary });
    } catch {
      setError('Could not read that file as JSON.');
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    await importAll(pendingImport.payload);
    setPendingImport(null);
  };

  if (!settings) return <ScreenHeader title="Settings" />;

  return (
    <div>
      <ScreenHeader title="Settings" />
      <div className="mx-auto max-w-3xl px-4 py-4">
        <Section title="Data">
          <Row>
            <span>Export all data</span>
            <Button size="sm" onClick={handleExport}>
              Export
            </Button>
          </Row>
          <Row>
            <span>Import from JSON</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => fileRef.current?.click()}
            >
              Choose file
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportFile(f);
                e.target.value = '';
              }}
            />
          </Row>
          {settings.lastExportAt && (
            <p className="px-4 pb-3 text-xs text-fg-subtle">
              Last export {format(new Date(settings.lastExportAt), "d MMM yyyy 'at' p")}
            </p>
          )}
          {error && (
            <p className="mx-4 mb-3 rounded-lg bg-danger/20 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
        </Section>

        <Section title="Preferences">
          <Row>
            <span>Units</span>
            <SegmentedControl
              value={settings.units}
              onChange={(v) => updateSettings({ units: v })}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
            />
          </Row>
          <Row>
            <span>Theme</span>
            <SegmentedControl
              value={settings.theme}
              onChange={(v) => updateSettings({ theme: v })}
              options={[
                { value: 'system', label: 'Auto' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </Row>
          <Row>
            <span>Default rest (sec)</span>
            <div className="w-44">
              <Stepper
                value={settings.defaultRestSeconds}
                step={15}
                min={0}
                max={600}
                onChange={(v) => updateSettings({ defaultRestSeconds: v })}
                ariaLabel="Default rest seconds"
              />
            </div>
          </Row>
        </Section>

        <Section title="Danger zone">
          <div className="px-4 pb-3 pt-1">
            {confirmingReset === 0 && (
              <Button
                variant="ghost"
                className="w-full text-danger"
                onClick={() => setConfirmingReset(1)}
              >
                Reset all data
              </Button>
            )}
            {confirmingReset === 1 && (
              <Button
                variant="danger"
                className="w-full"
                onClick={() => setConfirmingReset(2)}
              >
                Tap to confirm
              </Button>
            )}
            {confirmingReset === 2 && (
              <Button
                variant="danger"
                className="w-full"
                onClick={async () => {
                  await clearAll();
                  setConfirmingReset(0);
                }}
              >
                Tap once more to erase everything
              </Button>
            )}
          </div>
        </Section>
      </div>

      {pendingImport && (
        <div className="fixed inset-0 z-50 flex items-end animate-fade-in">
          <button
            className="absolute inset-0 bg-black/60"
            onClick={() => setPendingImport(null)}
            aria-label="Cancel"
          />
          <div className="relative z-10 mx-auto w-full max-w-2xl rounded-t-3xl bg-bg-elevated p-6 pb-10 animate-slide-up">
            <h2 className="text-xl font-semibold">Replace all data?</h2>
            <p className="mt-2 text-fg-muted">{pendingImport.summary}</p>
            <p className="mt-2 text-sm text-warning">
              This will overwrite everything currently in the app.
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                size="lg"
                variant="secondary"
                className="flex-1"
                onClick={() => setPendingImport(null)}
              >
                Cancel
              </Button>
              <Button
                size="lg"
                variant="danger"
                className="flex-1"
                onClick={confirmImport}
              >
                Replace data
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-fg-muted">
        {title}
      </h2>
      <div className="card divide-y divide-border overflow-hidden">
        {children}
      </div>
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex rounded-lg bg-bg-row p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`tap-target px-3 text-sm font-medium ${
            value === o.value ? 'rounded-md bg-bg-elevated' : 'text-fg-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
