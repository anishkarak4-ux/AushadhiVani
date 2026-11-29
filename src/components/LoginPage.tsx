import { useState } from 'react';
import {
  Activity,
  HeartHandshake,
  Lock,
  LogIn,
  Server,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  UserRound,
} from 'lucide-react';
import type { HostInfo, UserRole } from '../types/aushadhi';

interface LoginPageProps {
  hostInfo: HostInfo;
  authError: string | null;
  isSubmitting: boolean;
  onClearError: () => void;
  onLogin: (identifier: string, password: string) => Promise<void>;
  onRegister: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<void>;
}

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  title: string;
  route: string;
  name: string;
  identifier: string;
  password: string;
  description: string;
  badgeColor: string;
  icon: typeof Stethoscope;
}> = [
  {
    role: 'doctor',
    title: 'Doctor Account',
    route: '/doctor',
    name: 'Dr. Arvind Verma',
    identifier: 'doctor@aushadhivani.in',
    password: 'doctor123',
    description: '15s OPD voice Rx, safety checks & follow-up adherence',
    badgeColor: 'border-teal-200 bg-teal-50/70 text-teal-900',
    icon: Stethoscope,
  },
  {
    role: 'patient',
    title: 'Patient Account',
    route: '/patient',
    name: 'Ramesh Sharma (68)',
    identifier: 'patient@aushadhivani.in',
    password: 'patient123',
    description: 'Hindi/Bengali audio guide, "Kha li" voice logging & Q&A',
    badgeColor: 'border-indigo-200 bg-indigo-50/70 text-indigo-900',
    icon: UserRound,
  },
  {
    role: 'caregiver',
    title: 'Caregiver Account',
    route: '/caregiver',
    name: 'Ananya Sharma',
    identifier: 'caregiver@aushadhivani.in',
    password: 'caregiver123',
    description: 'Remote adherence dashboard & WhatsApp missed-dose alerts',
    badgeColor: 'border-rose-200 bg-rose-50/70 text-rose-900',
    icon: HeartHandshake,
  },
];

export function LoginPage({
  hostInfo,
  authError,
  isSubmitting,
  onClearError,
  onLogin,
  onRegister,
}: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('doctor@aushadhivani.in');
  const [password, setPassword] = useState('doctor123');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('patient');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await onLogin(identifier, password);
    } else {
      await onRegister({
        name: regName,
        email: regEmail,
        password: regPassword,
        role: regRole,
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-indigo-50/40 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Top Server Status Strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold text-slate-900">AushadhiVani</span>
              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                Common Login Portal
              </span>
            </div>
          </div>

          <span
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              hostInfo.serverConnected
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            {hostInfo.serverConnected
              ? `Live Server Connected (Port ${hostInfo.activePort})`
              : 'Static Fallback Mode (No Backend Detected)'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Overview + 3 Demo Accounts */}
          <div className="space-y-5 lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                One Host · Three Role-Locked Workspaces
              </p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                Sign in to AushadhiVani
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Doctor, Patient, and Caregiver all sign in from this single portal and automatically
                land in their own workspace (<code className="font-mono">/doctor</code>,{' '}
                <code className="font-mono">/patient</code>, or{' '}
                <code className="font-mono">/caregiver</code>). Open 3 browser tabs on this same
                address to test all 3 users side-by-side with live sync.
              </p>

              <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <span className="font-bold">No Firebase or Secret Keys Required:</span> Built-in
                  salted authentication + Server-Sent Events (SSE) real-time sync on port{' '}
                  {hostInfo.activePort}.
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                1-Click Demo Accounts (Each Tab Keeps Its Own Session)
              </p>

              {DEMO_ACCOUNTS.map((acct) => {
                const Icon = acct.icon;
                return (
                  <div
                    key={acct.role}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs ${acct.badgeColor}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-xl bg-white p-2 shadow-xs">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold">{acct.title}</span>
                          <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                            {acct.route}
                          </span>
                        </div>
                        <p className="text-xs font-semibold opacity-90">{acct.name}</p>
                        <p className="mt-0.5 text-xs opacity-80">{acct.description}</p>
                        <p className="mt-1 font-mono text-[11px]">
                          {acct.identifier} / {acct.password}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setMode('login');
                        setIdentifier(acct.identifier);
                        setPassword(acct.password);
                        void onLogin(acct.identifier, acct.password);
                      }}
                      className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
                    >
                      Sign In as {acct.role.charAt(0).toUpperCase() + acct.role.slice(1)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Common Login / Register Form */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-8">
              <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearError();
                    setMode('login');
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" /> Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearError();
                    setMode('register');
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" /> Create Account
                </button>
              </div>

              {authError && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {authError}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                {mode === 'login' ? (
                  <>
                    <div>
                      <label
                        htmlFor="login-identifier"
                        className="mb-1.5 block text-xs font-bold text-slate-700"
                      >
                        Email or Username
                      </label>
                      <input
                        id="login-identifier"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                        placeholder="doctor@aushadhivani.in"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="mb-1.5 block text-xs font-bold text-slate-700"
                      >
                        Password
                      </label>
                      <input
                        id="login-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                        placeholder="••••••••"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
                    >
                      <Lock className="h-4 w-4" />
                      {isSubmitting ? 'Signing In...' : 'Sign In'}
                    </button>
                  </>
                ) : (
                  <>
                    <div>
                      <label
                        htmlFor="reg-role"
                        className="mb-1.5 block text-xs font-bold text-slate-700"
                      >
                        Account Role
                      </label>
                      <select
                        id="reg-role"
                        value={regRole}
                        onChange={(e) => setRegRole(e.target.value as UserRole)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                      >
                        <option value="doctor">Doctor (OPD Clinic)</option>
                        <option value="patient">Patient (Home Care)</option>
                        <option value="caregiver">Family Caregiver</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-name"
                        className="mb-1.5 block text-xs font-bold text-slate-700"
                      >
                        Full Name
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                        placeholder="e.g. Dr. Meera Sen"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-email"
                        className="mb-1.5 block text-xs font-bold text-slate-700"
                      >
                        Email or Username
                      </label>
                      <input
                        id="reg-email"
                        type="text"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                        placeholder="meera@clinic.in"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-password"
                        className="mb-1.5 block text-xs font-bold text-slate-700"
                      >
                        Password
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        required
                        minLength={4}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                        placeholder="Create password"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-800 disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4" />
                      {isSubmitting ? 'Creating Account...' : 'Create Account & Sign In'}
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
