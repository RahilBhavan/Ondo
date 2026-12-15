import { FlowsShell } from '@/components/flows/FlowsShell';

export default function FlowsLoading() {
  return (
    <FlowsShell>
      <p role="status" className="text-sm text-[var(--mute)]">Loading weekly event logs…</p>
      <div aria-hidden className="space-y-6 motion-safe:animate-pulse">
        <div className="h-11 w-48 bg-[var(--hairline)]" />
        <div className="grid gap-8 border-t border-[var(--ink)] pt-6 lg:grid-cols-[15rem_1fr]">
          <div className="space-y-4">
            <div className="h-9 w-32 bg-[var(--hairline)]" />
            <div className="h-32 bg-[var(--hairline)]" />
          </div>
          <div className="h-80 bg-[var(--hairline)]" />
        </div>
      </div>
    </FlowsShell>
  );
}
