import { useRef, useState } from 'react';
import { Calendar, FileText, MapPin, Tag, X, Loader2, Settings2 } from 'lucide-react';
import type { ChurchEvent } from '../types';
import { todayIso } from '../utils/format';
import { CategoryManagerModal } from './CategoryManagerModal';
import { LocationPickerModal } from './LocationPickerModal';

interface EventFormModalProps {
  open: boolean;
  editingEvent?: ChurchEvent | null;
  categories: string[];
  onSaveCategories: (items: string[]) => Promise<void>;
  onSubmit: (payload: {
    title: string;
    category: string;
    date: string;
    location: string;
    locationUrl: string | null;
    description: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function EventFormModal({
  open,
  editingEvent,
  categories,
  onSaveCategories,
  onSubmit,
  onClose,
}: EventFormModalProps) {
  const defaultCat = editingEvent?.category || categories[0] || 'Gathering';
  const [title, setTitle] = useState(editingEvent?.title || '');
  const [category, setCategory] = useState<string>(defaultCat);
  const [date, setDate] = useState(editingEvent?.date || todayIso());
  const [location, setLocation] = useState(editingEvent?.location || '');
  const [locationUrl, setLocationUrl] = useState<string | null>(editingEvent?.locationUrl || null);
  const [description, setDescription] = useState(editingEvent?.description || '');
  const [showCatManager, setShowCatManager] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const dateInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const allCategoryOptions = categories.includes(category) ? categories : [category, ...categories];

  const openCalendar = () => {
    const el = dateInputRef.current;
    if (!el) return;
    el.focus();
    try {
      el.showPicker?.();
    } catch {
      // fallback: browser opens native input picker on click
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        title,
        category,
        date,
        location,
        locationUrl,
        description,
      });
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
          className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingEvent ? 'Edit Event Details' : 'Create New Info Page'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {editingEvent
                  ? 'Update title, category, calendar date, or map location.'
                  : 'Starts with 7 default age groups (customizable anytime).'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bible Education, Sunday Gathering, Youth Meet..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Category with Add/Edit/Remove manager */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Tag className="w-3.5 h-3.5 text-slate-400" />
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCatManager(true)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    <Settings2 className="w-3 h-3" />
                    Manage
                  </button>
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10"
                >
                  {allCategoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date with guaranteed Calendar Picker popup */}
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Date
                </label>
                <div className="relative flex items-center">
                  <input
                    ref={dateInputRef}
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    onClick={openCalendar}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-3 pr-9 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={openCalendar}
                    title="Open calendar"
                    className="absolute right-2 p-1 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Location with Type + Map Pin button */}
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Location / Hall (Optional)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Type place or tap Pin for map..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10"
                />
                <button
                  type="button"
                  onClick={() => setShowMapPicker(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-2 text-xs font-semibold transition cursor-pointer shrink-0"
                  title="Pick or pin map location"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Map Pin
                </button>
              </div>
              {locationUrl && (
                <a
                  href={locationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline mt-1"
                >
                  <MapPin className="w-3 h-3" /> Open pinned map location
                </a>
              )}
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                Description / Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Any instructions for leaders counting participants..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white shadow-sm cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingEvent ? 'Save Changes' : 'Create & Open'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <CategoryManagerModal
        key={showCatManager ? 'cat-open' : 'cat-closed'}
        open={showCatManager}
        categories={allCategoryOptions}
        onSave={async (items) => {
          await onSaveCategories(items);
          if (!items.includes(category) && items.length > 0) setCategory(items[0]);
        }}
        onClose={() => setShowCatManager(false)}
      />

      <LocationPickerModal
        key={showMapPicker ? 'map-open' : 'map-closed'}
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
