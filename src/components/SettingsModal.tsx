import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  optionalApiKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  optionalApiKey,
  onSaveKey,
  onClose,
}: SettingsModalProps) {
  const [draftKey, setDraftKey] = useState(optionalApiKey);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(optionalApiKey);
    }
  }, [isOpen, optionalApiKey]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <KeyRound className="h-5 w-5 text-teal-700" />
            Optional AI Key Settings
          </h3>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <p>
            <strong>Zero-Key Guarantee:</strong> AushadhiVani works 100% end-to-end without any
            API keys using our built-in Indian Rx glossary, self-correction parser, and browser speech.
          </p>
        </div>

        <label
          htmlFor="optional-gemini-key"
          className="mb-1.5 block text-xs font-semibold text-slate-600"
        >
          Optional Google Gemini API Key (for live cloud normalization)
        </label>
        <input
          id="optional-gemini-key"
          type="password"
          value={draftKey}
          onChange={(e) => setDraftKey(e.target.value)}
          placeholder="Leave blank to use zero-key local mode"
          className="mb-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setDraftKey('');
              onSaveKey('');
              onClose();
            }}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Clear Key
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveKey(draftKey.trim());
              onClose();
            }}
            className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
