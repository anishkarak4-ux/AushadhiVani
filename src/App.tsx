import { useState } from 'react';
import {
  Activity,
  HeartHandshake,
  LogOut,
  RotateCcw,
  Server,
  Settings,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { CaregiverView } from './components/CaregiverView';
import { DoctorView } from './components/DoctorView';
import { LoginPage } from './components/LoginPage';
import { PatientView } from './components/PatientView';
import { SettingsModal } from './components/SettingsModal';
import { useAushadhiStore } from './hooks/useAushadhiStore';
import type { UserRole } from './types/aushadhi';

const ROLE_META: Record<
  UserRole,
  { label: string; badgeClass: string; icon: typeof Stethoscope }
> = {
  doctor: {
    label: 'Doctor Workspace',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    icon: Stethoscope,
  },
  patient: {
    label: 'Patient Workspace',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: UserRound,
  },
  caregiver: {
    label: 'Caregiver Workspace',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: HeartHandshake,
  },
};

export function App() {
  const {
    authReady,
    currentUser,
    hostInfo,
    authError,
    clearAuthError,
    isAuthSubmitting,
    state,
    optionalApiKey,
    setOptionalApiKey,
    syncNotice,
    setSyncNotice,
    adherenceSummary,
    caregiverAlerts,
    login,
    register,
    logout,
    setPatientLanguage,
    confirmAndSendPrescription,
    addPatientMedicine,
    logDoseStatus,
    triggerNextDueReminder,
    simulateConsecutiveMisses,
    resetDemoData,
  } = useAushadhiStore();

  const [settingsOpen, setSettingsOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-600">
        Connecting to AushadhiVani...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        hostInfo={hostInfo}
        authError={authError}
        isSubmitting={isAuthSubmitting}
        onClearError={clearAuthError}
        onLogin={login}
        onRegister={register}
      />
    );
  }

  const meta = ROLE_META[currentUser.role];
  const RoleIcon = meta.icon;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  AushadhiVani
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                >
                  <RoleIcon className="h-3 w-3" />
                  {meta.label}
                </span>
                {hostInfo.serverConnected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Server className="h-3 w-3" />
                    Live Sync
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Signed in as <span className="font-semibold text-slate-700">{currentUser.name}</span>{' '}
                ({currentUser.subtitle})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              title="Optional AI Key Settings"
            >
              <Settings className="h-3.5 w-3.5" />
              {optionalApiKey.trim() ? 'AI Key Active' : 'Zero-Key Mode'}
            </button>
            <button
              type="button"
              onClick={() => void resetDemoData()}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              title="Reset Demo Data"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {syncNotice && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-900">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-indigo-600 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {currentUser.role === 'doctor' && (
          <DoctorView
            patientName={state.patientName}
            patientAge={state.patientAge}
            patientLanguage={state.patientLanguage}
            optionalApiKey={optionalApiKey}
            adherenceSummary={adherenceSummary}
            onConfirmAndSend={confirmAndSendPrescription}
          />
        )}

        {currentUser.role === 'patient' && (
          <PatientView
            patientName={state.patientName}
            language={state.patientLanguage}
            onChangeLanguage={setPatientLanguage}
            items={state.items}
            doseLogs={state.doseLogs}
            onTriggerDoseReminder={triggerNextDueReminder}
            onLogDose={logDoseStatus}
            onAddSelfMedicine={addPatientMedicine}
          />
        )}

        {currentUser.role === 'caregiver' && (
          <CaregiverView
            patientName={state.patientName}
            caregiverName={state.caregiverName}
            adherenceSummary={adherenceSummary}
            alerts={caregiverAlerts}
            doseLogs={state.doseLogs}
            onSimulateConsecutiveMisses={() => void simulateConsecutiveMisses()}
          />
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        optionalApiKey={optionalApiKey}
        onSaveKey={setOptionalApiKey}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
