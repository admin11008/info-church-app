import { useState } from 'react';
import { Loader2, MapPin, PlusCircle, X } from 'lucide-react';
import type { SubPage } from '../types';
import { LocationPickerModal } from './LocationPickerModal';

interface SubPageFormModalProps {
  open: boolean;
  editingSubPage?: SubPage | null;
  onSubmit: (payload: {
    title: string;
    location: string;
    locationUrl: string | null;
  }) => Promise<void>;
  onClose: () => void;
}

export function SubPageFormModal({
  open,
  editingSubPage,
  onSubmit,
  onClose,
}: SubPageFormModalProps) {
  const [title, setTitle] = useState(editingSubPage?.title || '');
  const [location, setLocation] = useState(editingSubPage?.location || '');
  const [locationUrl, setLocationUrl] = useState<string | null>(editingSubPage?.locationUrl || null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSubmit({ title: title.trim(), location: location.trim(), locationUrl });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <PlusCircle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {editingSubPage ? 'Edit Sub Page' : 'Add Sub Page'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  e.g. Nellore, Ongole, Gudur, Tirupathi
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sub Page Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Nellore, Ongole, Gudur, Tirupathi"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Location (Optional)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Type place or pin on map..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowMapPicker(true)}
                  title="Pin Map Location"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-2 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Pin
                </button>
              </div>
              {locationUrl && (
                <a
                  href={locationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline mt-1 font-medium"
                >
                  <MapPin className="w-3 h-3" /> Map pin attached
                </a>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingSubPage ? 'Save' : 'Create Sub Page'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <LocationPickerModal
        key={showMapPicker ? 'sub-map-open' : 'sub-map-closed'}
        open={showMapPicker}
        initialLocation={location}
        initialUrl={locationUrl}
        onSelect={(loc, url) => {
          setLocation(loc);
          setLocationUrl(url);
        }}
        onClose={() => setShowMapPicker(false)}
      />
    </>
  );
}
