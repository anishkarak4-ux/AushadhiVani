import { AlertTriangle, Bell, CheckCircle2, MessageSquareWarning, ShieldAlert } from 'lucide-react';
import type { AdherenceSummary, CaregiverAlert, DoseLogEntry } from '../types/aushadhi';

interface CaregiverViewProps {
  patientName: string;
  caregiverName: string;
  adherenceSummary: AdherenceSummary;
  alerts: CaregiverAlert[];
  doseLogs: DoseLogEntry[];
  onSimulateConsecutiveMisses: () => void;
}

export function CaregiverView({
  patientName,
  caregiverName,
  adherenceSummary,
  alerts,
  doseLogs,
  onSimulateConsecutiveMisses,
}: CaregiverViewProps) {
  const recentLogs = [...doseLogs].reverse().slice(0, 12);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Remote Family Caregiver Dashboard · {caregiverName}
          </p>
          <h2 className="mt-0.5 text-xl font-extrabold text-slate-900">
            Monitoring {patientName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {patientName} took{' '}
            <span className="font-bold text-slate-900">
              {adherenceSummary.takenCount} of {adherenceSummary.totalScheduled}
            </span>{' '}
            tracked doses ({adherenceSummary.adherencePercent}%).
            {adherenceSummary.weakestSlot
              ? ` Most missed slot: ${adherenceSummary.weakestSlot}.`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onSimulateConsecutiveMisses}
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800 hover:bg-rose-100"
        >
          <ShieldAlert className="h-4 w-4" />
          Simulate 2 Missed Night Doses
        </button>
      </section>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Adherence Rate</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {adherenceSummary.adherencePercent}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Doses Taken</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {adherenceSummary.takenCount} / {adherenceSummary.totalScheduled}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Consecutive Misses</p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              adherenceSummary.consecutiveMisses >= 2
                ? 'text-rose-600'
                : 'text-slate-900'
            }`}
          >
            {adherenceSummary.consecutiveMisses}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Low-Stock Medicines</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">
            {adherenceSummary.lowStockItems.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Simulated WhatsApp / SMS Alert Feed */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <Bell className="h-5 w-5 text-rose-600" />
            Automated Caregiver Alerts (WhatsApp / SMS)
          </h3>
          {alerts.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-5 w-5" />
              All doses and stock look healthy!
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-4 ${
                    alert.severity === 'critical'
                      ? 'border-rose-300 bg-rose-50'
                      : 'border-amber-300 bg-amber-50'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      {alert.severity === 'critical' ? (
                        <MessageSquareWarning className="h-4 w-4 text-rose-600" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      )}
                      {alert.title}
                    </span>
                    <span className="rounded bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {alert.channel}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">{alert.message}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                    {alert.createdAt}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Voice-Logged Dose Audit Trail */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="mb-4 text-base font-bold text-slate-900">
            Dose Log & Voice Check-In History
          </h3>
          <div className="divide-y divide-slate-100">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {log.drugName} {log.strength}{' '}
                    <span className="font-normal text-slate-500">
                      ({log.slot} · {log.scheduledTimeLabel})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {log.loggedAt ?? 'Pending'}
                    {log.spokenUtterance
                      ? ` · Logged via voice ("${log.spokenUtterance}")`
                      : log.loggedVia === 'button'
                        ? ' · Logged via button'
                        : ''}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                    log.status === 'taken'
                      ? 'bg-emerald-100 text-emerald-800'
                      : log.status === 'missed'
                        ? 'bg-rose-100 text-rose-800'
                        : log.status === 'snoozed'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {log.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
