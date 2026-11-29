import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildDailyDoseEntries,
  computeAdherenceSummary,
  createSeedData,
  generateCaregiverAlerts,
} from '../engine/adherenceEngine';
import type {
  AuthUser,
  DoseLogEntry,
  HostInfo,
  LanguageCode,
  PrescriptionItem,
  UserRole,
} from '../types/aushadhi';

const FALLBACK_STORAGE_KEY = 'aushadhivani_state_v1';
const FALLBACK_CHANNEL_NAME = 'aushadhivani_live_sync';
const TAB_TOKEN_STORAGE_KEY = 'aushadhivani_tab_token';
const TAB_FALLBACK_USER_KEY = 'aushadhivani_tab_user';

interface ClinicalState {
  patientName: string;
  patientAge: number;
  caregiverName: string;
  patientLanguage: LanguageCode;
  items: PrescriptionItem[];
  doseLogs: DoseLogEntry[];
  lastActivityNotice?: string;
}

const FALLBACK_USERS: Array<AuthUser & { password: string }> = [
  {
    id: 'usr_doctor_1',
    username: 'dr.verma',
    email: 'doctor@aushadhivani.in',
    password: 'doctor123',
    role: 'doctor',
    name: 'Dr. Arvind Verma',
    subtitle: 'OPD General Physician · Clinic #1',
  },
  {
    id: 'usr_patient_1',
    username: 'ramesh',
    email: 'patient@aushadhivani.in',
    password: 'patient123',
    role: 'patient',
    name: 'Ramesh Sharma',
    subtitle: 'Age 68 · Chronic Care Patient',
  },
  {
    id: 'usr_caregiver_1',
    username: 'ananya',
    email: 'caregiver@aushadhivani.in',
    password: 'caregiver123',
    role: 'caregiver',
    name: 'Ananya Sharma',
    subtitle: 'Family Caregiver · Bengaluru',
  },
];

function syncUrlToRole(role: UserRole | null) {
  if (typeof window === 'undefined') return;
  const targetPath = role ? `/${role}` : '/';
  if (window.location.pathname !== targetPath) {
    window.history.replaceState(null, '', targetPath);
  }
}

function loadFallbackClinical(): ClinicalState {
  if (typeof window === 'undefined') {
    return { ...createSeedData(), patientLanguage: 'hi' };
  }
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClinicalState;
      if (Array.isArray(parsed.items) && Array.isArray(parsed.doseLogs)) {
        return parsed;
      }
    }
  } catch {
    // ignore invalid storage
  }
  return { ...createSeedData(), patientLanguage: 'hi' };
}

export function useAushadhiStore() {
  const [hostInfo, setHostInfo] = useState<HostInfo>(() => ({
    activePort: typeof window !== 'undefined' ? Number(window.location.port || 3000) : 3000,
    serverConnected: false,
    mode: 'unified-server',
  }));
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    typeof window !== 'undefined' ? window.sessionStorage.getItem(TAB_TOKEN_STORAGE_KEY) : null
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);

  const [state, setState] = useState<ClinicalState>(loadFallbackClinical);
  const [optionalApiKey, setOptionalApiKey] = useState<string>(
    () => (import.meta.env.VITE_OPTIONAL_GEMINI_KEY as string | undefined) ?? ''
  );
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const res = await fetch('/api/host-info');
        if (!res.ok) throw new Error('No backend');
        const info = (await res.json()) as Omit<HostInfo, 'serverConnected'>;
        if (cancelled) return;

        setHostInfo({ ...info, serverConnected: true });

        const savedToken = window.sessionStorage.getItem(TAB_TOKEN_STORAGE_KEY);
        if (savedToken) {
          const meRes = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${savedToken}` },
          });
          if (meRes.ok) {
            const payload = (await meRes.json()) as {
              user: AuthUser;
              clinical: ClinicalState;
            };
            if (!cancelled) {
              setCurrentUser(payload.user);
              setState(payload.clinical);
              setToken(savedToken);
              syncUrlToRole(payload.user.role);
            }
          } else {
            window.sessionStorage.removeItem(TAB_TOKEN_STORAGE_KEY);
            if (!cancelled) {
              setToken(null);
              syncUrlToRole(null);
            }
          }
        } else {
          syncUrlToRole(null);
        }
      } catch {
        if (cancelled) return;
        setHostInfo((prev) => ({ ...prev, serverConnected: false }));
        const savedUserRaw = window.sessionStorage.getItem(TAB_FALLBACK_USER_KEY);
        if (savedUserRaw) {
          try {
            const user = JSON.parse(savedUserRaw) as AuthUser;
            setCurrentUser(user);
            syncUrlToRole(user.role);
          } catch {
            window.sessionStorage.removeItem(TAB_FALLBACK_USER_KEY);
            syncUrlToRole(null);
          }
        } else {
          syncUrlToRole(null);
        }
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hostInfo.serverConnected || !token || !currentUser) return;
    const source = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    source.onmessage = (event) => {
      try {
        const clinical = JSON.parse(event.data) as ClinicalState;
        setState(clinical);
        if (clinical.lastActivityNotice) {
          setSyncNotice(clinical.lastActivityNotice);
        }
      } catch {
        // ignore parse errors
      }
    };
    return () => source.close();
  }, [currentUser, hostInfo.serverConnected, token]);

  useEffect(() => {
    if (hostInfo.serverConnected || typeof window === 'undefined' || !('BroadcastChannel' in window)) {
      return;
    }
    const channel = new BroadcastChannel(FALLBACK_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<ClinicalState>) => {
      if (event.data && Array.isArray(event.data.items)) {
        setState(event.data);
        if (event.data.lastActivityNotice) {
          setSyncNotice(event.data.lastActivityNotice);
        }
      }
    };
    return () => channel.close();
  }, [hostInfo.serverConnected]);

  const persistFallback = useCallback((next: ClinicalState) => {
    setState(next);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(next));
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel(FALLBACK_CHANNEL_NAME);
        ch.postMessage(next);
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const authedPost = useCallback(
    async <T,>(url: string, body: unknown): Promise<T | null> => {
      if (!token) return null;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setSyncNotice(err.error ?? `Request failed (${res.status})`);
        return null;
      }
      return (await res.json()) as T;
    },
    [token]
  );

  const login = useCallback(
    async (identifier: string, password: string) => {
      setIsAuthSubmitting(true);
      setAuthError(null);
      try {
        if (hostInfo.serverConnected) {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier, password }),
          });
          const payload = (await res.json()) as {
            token?: string;
            user?: AuthUser;
            clinical?: ClinicalState;
            error?: string;
          };
          if (!res.ok || !payload.token || !payload.user || !payload.clinical) {
            setAuthError(payload.error ?? 'Login failed.');
            return;
          }
          window.sessionStorage.setItem(TAB_TOKEN_STORAGE_KEY, payload.token);
          setToken(payload.token);
          setCurrentUser(payload.user);
          setState(payload.clinical);
          setSyncNotice(null);
          syncUrlToRole(payload.user.role);
          return;
        }

        const normalized = identifier.trim().toLowerCase();
        const found = FALLBACK_USERS.find(
          (u) =>
            (u.email === normalized || u.username === normalized) &&
            u.password === password
        );
        if (!found) {
          setAuthError('Invalid username/email or password.');
          return;
        }
        const safeUser: AuthUser = {
          id: found.id,
          username: found.username,
          email: found.email,
          role: found.role,
          name: found.name,
          subtitle: found.subtitle,
        };
        window.sessionStorage.setItem(TAB_FALLBACK_USER_KEY, JSON.stringify(safeUser));
        setCurrentUser(safeUser);
        syncUrlToRole(safeUser.role);
      } finally {
        setIsAuthSubmitting(false);
      }
    },
    [hostInfo.serverConnected]
  );

  const register = useCallback(
    async (params: { name: string; email: string; password: string; role: UserRole }) => {
      setIsAuthSubmitting(true);
      setAuthError(null);
      try {
        if (hostInfo.serverConnected) {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
          });
          const payload = (await res.json()) as {
            token?: string;
            user?: AuthUser;
            clinical?: ClinicalState;
            error?: string;
          };
          if (!res.ok || !payload.token || !payload.user || !payload.clinical) {
            setAuthError(payload.error ?? 'Registration failed.');
            return;
          }
          window.sessionStorage.setItem(TAB_TOKEN_STORAGE_KEY, payload.token);
          setToken(payload.token);
          setCurrentUser(payload.user);
          setState(payload.clinical);
          syncUrlToRole(payload.user.role);
          return;
        }

        const safeUser: AuthUser = {
          id: `usr_${Date.now()}`,
          username: params.email.trim().toLowerCase(),
          email: params.email.trim().toLowerCase(),
          role: params.role,
          name: params.name.trim(),
          subtitle: `${params.role.toUpperCase()} Account`,
        };
        window.sessionStorage.setItem(TAB_FALLBACK_USER_KEY, JSON.stringify(safeUser));
        setCurrentUser(safeUser);
        syncUrlToRole(safeUser.role);
      } finally {
        setIsAuthSubmitting(false);
      }
    },
    [hostInfo.serverConnected]
  );

  const logout = useCallback(async () => {
    if (hostInfo.serverConnected && token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    window.sessionStorage.removeItem(TAB_TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(TAB_FALLBACK_USER_KEY);
    setToken(null);
    setCurrentUser(null);
    setAuthError(null);
    setSyncNotice(null);
    syncUrlToRole(null);
  }, [hostInfo.serverConnected, token]);

  const setPatientLanguage = useCallback(
    async (patientLanguage: LanguageCode) => {
      if (hostInfo.serverConnected) {
        const res = await authedPost<{ clinical: ClinicalState }>('/api/patient/language', {
          language: patientLanguage,
        });
        if (res?.clinical) setState(res.clinical);
        return;
      }
      persistFallback({ ...state, patientLanguage });
    },
    [authedPost, hostInfo.serverConnected, persistFallback, state]
  );

  const confirmAndSendPrescription = useCallback(
    async (newItems: PrescriptionItem[]) => {
      if (hostInfo.serverConnected) {
        const res = await authedPost<{ clinical: ClinicalState }>('/api/prescriptions/confirm', {
          items: newItems,
        });
        if (res?.clinical) {
          setState(res.clinical);
          setSyncNotice(
            res.clinical.lastActivityNotice ??
              `Confirmed ${newItems.length} medicine(s) and synced to patient.`
          );
        }
        return;
      }

      const historyLogs = state.doseLogs.filter((d) => d.dayOffset < 0);
      const todayLogs = buildDailyDoseEntries(newItems, 0).map((entry, idx) =>
        idx === 0 ? { ...entry, status: 'due' as const } : entry
      );
      persistFallback({
        ...state,
        items: newItems,
        doseLogs: [...historyLogs, ...todayLogs],
        lastActivityNotice: `Confirmed ${newItems.length} medicine(s) and pushed to ${state.patientName}.`,
      });
    },
    [authedPost, hostInfo.serverConnected, persistFallback, state]
  );

  const addPatientMedicine = useCallback(
    async (item: PrescriptionItem) => {
      if (hostInfo.serverConnected) {
        const res = await authedPost<{ clinical: ClinicalState }>('/api/patient/medicines', {
          item,
        });
        if (res?.clinical) setState(res.clinical);
        return;
      }
      const nextItems = [...state.items, item];
      const newTodayLogs = buildDailyDoseEntries([item], 0);
      persistFallback({
        ...state,
        items: nextItems,
        doseLogs: [...state.doseLogs, ...newTodayLogs],
        lastActivityNotice: `Added ${item.drugName} to daily schedule.`,
      });
    },
    [authedPost, hostInfo.serverConnected, persistFallback, state]
  );

  const logDoseStatus = useCallback(
    async (
      doseId: string,
      action: 'taken' | 'snoozed' | 'missed',
      via: 'voice' | 'button' | 'auto_timeout',
      utterance?: string
    ) => {
      if (hostInfo.serverConnected) {
        const res = await authedPost<{ clinical: ClinicalState }>(
          `/api/doses/${encodeURIComponent(doseId)}/log`,
          { action, via, utterance }
        );
        if (res?.clinical) setState(res.clinical);
        return;
      }

      const nowLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      let targetItemId: string | null = null;
      let pillsConsumed = 0;
      const updatedLogs = state.doseLogs.map((log) => {
        if (log.id !== doseId) return log;
        if (action === 'taken') {
          targetItemId = log.itemId;
          pillsConsumed = log.tabletsPerSlot;
          return {
            ...log,
            status: 'taken' as const,
            loggedAt: `Today · ${nowLabel}`,
            loggedVia: via,
            spokenUtterance: utterance,
          };
        }
        if (action === 'snoozed') {
          const nextSnoozeCount = log.snoozeCount + 1;
          const escalated = nextSnoozeCount >= 2;
          return {
            ...log,
            snoozeCount: nextSnoozeCount,
            status: escalated ? ('missed' as const) : ('snoozed' as const),
            loggedAt: escalated ? `Today · ${nowLabel} (Missed)` : 'Snoozed 15m',
            loggedVia: via,
            spokenUtterance: utterance,
          };
        }
        return {
          ...log,
          status: 'missed' as const,
          loggedAt: `Today · ${nowLabel} (Missed)`,
          loggedVia: via,
          spokenUtterance: utterance,
        };
      });
      const updatedItems = state.items.map((item) =>
        item.id === targetItemId
          ? { ...item, remainingPills: Math.max(0, item.remainingPills - pillsConsumed) }
          : item
      );
      persistFallback({ ...state, items: updatedItems, doseLogs: updatedLogs });
    },
    [authedPost, hostInfo.serverConnected, persistFallback, state]
  );

  const triggerNextDueReminder = useCallback(async (): Promise<DoseLogEntry | null> => {
    if (hostInfo.serverConnected) {
      const res = await authedPost<{
        clinical: ClinicalState;
        dueDose: DoseLogEntry | null;
      }>('/api/doses/trigger', {});
      if (res?.clinical) setState(res.clinical);
      return res?.dueDose ?? null;
    }

    const existingDue = state.doseLogs.find(
      (d) => d.dayOffset === 0 && (d.status === 'due' || d.status === 'snoozed')
    );
    if (existingDue) {
      const updated = state.doseLogs.map((d) =>
        d.id === existingDue.id ? { ...d, status: 'due' as const } : d
      );
      persistFallback({ ...state, doseLogs: updated });
      return { ...existingDue, status: 'due' };
    }
    const nextUpcoming = state.doseLogs.find(
      (d) => d.dayOffset === 0 && d.status === 'upcoming'
    );
    if (nextUpcoming) {
      const updated = state.doseLogs.map((d) =>
        d.id === nextUpcoming.id ? { ...d, status: 'due' as const } : d
      );
      persistFallback({ ...state, doseLogs: updated });
      return { ...nextUpcoming, status: 'due' };
    }
    const firstToday = state.doseLogs.find((d) => d.dayOffset === 0);
    if (firstToday) {
      const updated = state.doseLogs.map((d) =>
        d.id === firstToday.id ? { ...d, status: 'due' as const, snoozeCount: 0 } : d
      );
      persistFallback({ ...state, doseLogs: updated });
      return { ...firstToday, status: 'due', snoozeCount: 0 };
    }
    return null;
  }, [authedPost, hostInfo.serverConnected, persistFallback, state]);

  const simulateConsecutiveMisses = useCallback(async () => {
    if (hostInfo.serverConnected) {
      const res = await authedPost<{ clinical: ClinicalState }>(
        '/api/caregiver/simulate-misses',
        {}
      );
      if (res?.clinical) setState(res.clinical);
      return;
    }
    let injected = 0;
    const updatedLogs = state.doseLogs.map((log) => {
      if (log.dayOffset === 0 && log.status !== 'missed' && injected < 2) {
        injected += 1;
        return {
          ...log,
          status: 'missed' as const,
          snoozeCount: 2,
          loggedAt: 'Today · Missed reminder',
          loggedVia: 'auto_timeout' as const,
        };
      }
      return log;
    });
    persistFallback({
      ...state,
      doseLogs: updatedLogs,
      lastActivityNotice: 'Simulated 2 consecutive missed doses — Caregiver alert fired.',
    });
  }, [authedPost, hostInfo.serverConnected, persistFallback, state]);

  const resetDemoData = useCallback(async () => {
    if (hostInfo.serverConnected) {
      const res = await authedPost<{ clinical: ClinicalState }>('/api/reset', {});
      if (res?.clinical) {
        setState(res.clinical);
        setSyncNotice('Demo baseline restored across all connected tabs.');
      }
      return;
    }
    const fresh = {
      ...createSeedData(),
      patientLanguage: state.patientLanguage,
      lastActivityNotice: 'Demo baseline restored.',
    };
    persistFallback(fresh);
  }, [authedPost, hostInfo.serverConnected, persistFallback, state.patientLanguage]);

  const adherenceSummary = useMemo(
    () => computeAdherenceSummary(state.items, state.doseLogs),
    [state.doseLogs, state.items]
  );

  const caregiverAlerts = useMemo(
    () => generateCaregiverAlerts(state.patientName, adherenceSummary, state.doseLogs),
    [adherenceSummary, state.doseLogs, state.patientName]
  );

  return {
    authReady,
    currentUser,
    hostInfo,
    authError,
    clearAuthError: () => setAuthError(null),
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
  };
}
