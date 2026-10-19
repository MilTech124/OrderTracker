import { useState } from 'react';
import { Check, Copy, KeyRound, Loader2, TriangleAlert } from 'lucide-react';
import { api } from '../../lib/api.js';

/**
 * Generowanie/unieważnianie klucza API firmy. Klucz jest pokazywany JEDEN raz — po odświeżeniu
 * widać tylko fakt jego istnienia. Używane dla klucza zamówień i klucza lokalizatorów GPS.
 *  - path: endpoint (POST generuje, DELETE cofa), np. '/companies/current/api-key'
 *  - hasKey/createdAt: stan z GET /companies/current, onChange({hasKey, createdAt}) po zmianie
 */
export default function ApiKeyCard({ path, hasKey, createdAt, onChange, label = 'klucz API', children }) {
  const [newKey, setNewKey] = useState(''); // pokazany raz po wygenerowaniu
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    if (hasKey && !window.confirm(
      `Firma ma już ${label}. Wygenerowanie nowego unieważni stary — integracje korzystające ze starego klucza przestaną działać. Kontynuować?`
    )) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post(path);
      setNewKey(data.apiKey);
      onChange({ hasKey: true, createdAt: data.apiKeyCreatedAt });
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się wygenerować klucza');
    } finally {
      setSaving(false);
    }
  }

  async function revoke() {
    if (!window.confirm('Cofnąć klucz? Wszystkie integracje korzystające z tego klucza przestaną działać natychmiast.')) return;
    setSaving(true);
    setError('');
    try {
      await api.delete(path);
      setNewKey('');
      onChange({ hasKey: false, createdAt: null });
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się cofnąć klucza');
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // użytkownik może skopiować ręcznie
    }
  }

  return (
    <>
      {newKey ? (
        <div className="space-y-2.5">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" />
            <span>
              Skopiuj klucz teraz: <b>nie będzie więcej pokazany</b>. Jeśli go zgubisz, trzeba będzie
              wygenerować nowy (stary przestanie działać).
            </span>
          </div>
          <div className="flex gap-2">
            <input
              readOnly
              value={newKey}
              aria-label={`Nowy ${label}`}
              className="input flex-1 font-mono text-xs"
              onFocus={(e) => e.target.select()}
            />
            <button type="button" onClick={copy} className="btn btn-secondary shrink-0">
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Skopiowano' : 'Kopiuj'}
            </button>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          {hasKey ? (
            <>
              <span className="inline-flex h-6 items-center gap-1 rounded-[4px] bg-success px-2 text-xs text-white">
                <Check size={13} strokeWidth={3} /> Klucz aktywny
              </span>
              {createdAt && (
                <span className="text-xs font-normal text-slate-500">
                  utworzony: {new Date(createdAt).toLocaleString('pl-PL')}
                </span>
              )}
            </>
          ) : (
            <span className="font-normal text-slate-600">Brak klucza. Wygeneruj, aby uruchomić integrację.</span>
          )}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={generate} disabled={saving} className="btn btn-primary flex-1">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
          {hasKey ? 'Wygeneruj nowy klucz' : 'Wygeneruj klucz'}
        </button>
        {hasKey && !newKey && (
          <button type="button" onClick={revoke} disabled={saving} className="btn btn-secondary">
            Cofnij klucz
          </button>
        )}
      </div>
      {children}
    </>
  );
}
