import { useRef, useState } from 'react';
import { Calendar, Clock, FileText, MapPin, Tag, X, Loader2, Settings2 } from 'lucide-react';
import type { ChurchEvent } from '../types';
import { CategoryManagerModal } from './CategoryManagerModal';
import { LocationPickerModal } from './LocationPickerModal';

function splitDateTime(val?: string | null): { d: string; t: string } {
  if (!val) return { d: '', t: '' };
  const [d = '', tRaw = ''] = val.split('T');
  return { d, t: tRaw.slice(0, 5) };
}

function joinDateTime(d: string, t: string): string | null {
  if (!d) return null;
  return `${d}T${t || '00:00'}`;
}

interface EventFormModalProps {
  open: boolean;
  editingEvent?: ChurchEvent | null;
  categories: string[];
  onSaveCategories: (items: string[]) => Promise<void>;
  onSubmit: (payload: {
    title: string;
    category: string;
    date: string;
    time: string | null;
    location: string;
    locationUrl: string | null;
    description: string;
    confirmationAt: string | null;
    reportAt: string | null;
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
  const initConf = splitDateTime(editingEvent?.confirmationAt);
  const initRep = splitDateTime(editingEvent?.reportAt);

  // Clean empty defaults when creating a new page!
  const [title, setTitle] = useState(editingEvent?.title || '');
  const [category, setCategory] = useState<string>(editingEvent?.category || '');
  const [date, setDate] = useState(editingEvent?.date || '');
  const [time, setTime] = useState(editingEvent?.time || '');
  const [location, setLocation] = useState(editingEvent?.location || '');
  const [locationUrl, setLocationUrl] = useState<string | null>(editingEvent?.locationUrl || null);
  const [description, setDescription] = useState(editingEvent?.description || '');

  const [confDate, setConfDate] = useState(initConf.d);
  const [confTime, setConfTime] = useState(initConf.t);
  const [repDate, setRepDate] = useState(initRep.d);
  const [repTime, setRepTime] = useState(initRep.t);

  const [showCatManager, setShowCatManager] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);
  const confDateRef = useRef<HTMLInputElement>(null);
  const confTimeRef = useRef<HTMLInputElement>(null);
  const repDateRef = useRef<HTMLInputElement>(null);
  const repTimeRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const allCategoryOptions =
    category && !categories.includes(category) ? [category, ...categories] : categories;

  const openPicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    try {
      el.showPicker?.();
    } catch {
      // browser fallback
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        category: category.trim() || 'Other',
        date,
        time: time || null,
        location,
        locationUrl,
        description,
        confirmationAt: joinDateTime(confDate, confTime),
        reportAt: joinDateTime(repDate, repTime),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-4 animate-fade-in"
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-scale-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingEvent ? 'Edit Event Details' : 'Create New Info Page'}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-3 overflow-y-auto custom-scroll">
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
                placeholder="Enter title"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10"
              />
            </div>

            {/* Category with Manage */}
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
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="">Select category</option>
                {allCategoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Schedule Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Schedule Date
                  </label>
                  {date && (
                    <button
                      type="button"
                      onClick={() => setDate('')}
                      className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <input
                    ref={dateInputRef}
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    onClick={() => openPicker(dateInputRef)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-3 pr-9 py-2 text-sm outline-none focus:border-blue-600 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => openPicker(dateInputRef)}
                    title="Open calendar"
                    className="absolute right-2 p-1 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Schedule Time
                  </label>
                  {time && (
                    <button
                      type="button"
                      onClick={() => setTime('')}
                      className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <input
                    ref={timeInputRef}
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    onClick={() => openPicker(timeInputRef)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-3 pr-9 py-2 text-sm outline-none focus:border-blue-600 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => openPicker(timeInputRef)}
                    title="Open clock"
                    className="absolute right-2 p-1 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Optional Auto-Switch Status Timers with SEPARATE Calendar & Clock pickers! */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
              <p className="text-[11px] font-bold text-slate-700">
                Auto Status Switch Timers{' '}
                <span className="font-normal text-slate-500">(Optional)</span>
              </p>

              {/* Confirmation Date + Time */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-bold text-amber-800">
                    Confirmation Auto Time
                  </label>
                  {(confDate || confTime) && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfDate('');
                        setConfTime('');
                      }}
                      className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative flex items-center">
                    <input
                      ref={confDateRef}
                      type="date"
                      value={confDate}
                      onChange={(e) => setConfDate(e.target.value)}
                      onClick={() => openPicker(confDateRef)}
                      className="w-full rounded-lg border border-amber-300 bg-white pl-2.5 pr-8 py-1.5 text-[11px] outline-none focus:border-amber-500 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => openPicker(confDateRef)}
                      title="Open calendar"
                      className="absolute right-1.5 p-1 rounded text-amber-700 hover:bg-amber-50 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      ref={confTimeRef}
                      type="time"
                      value={confTime}
                      onChange={(e) => setConfTime(e.target.value)}
                      onClick={() => openPicker(confTimeRef)}
                      className="w-full rounded-lg border border-amber-300 bg-white pl-2.5 pr-8 py-1.5 text-[11px] outline-none focus:border-amber-500 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => openPicker(confTimeRef)}
                      title="Open clock"
                      className="absolute right-1.5 p-1 rounded text-amber-700 hover:bg-amber-50 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Report Date + Time */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-bold text-emerald-800">
                    Report Auto Time
                  </label>
                  {(repDate || repTime) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRepDate('');
                        setRepTime('');
                      }}
                      className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative flex items-center">
                    <input
                      ref={repDateRef}
                      type="date"
                      value={repDate}
                      onChange={(e) => setRepDate(e.target.value)}
                      onClick={() => openPicker(repDateRef)}
                      className="w-full rounded-lg border border-emerald-300 bg-white pl-2.5 pr-8 py-1.5 text-[11px] outline-none focus:border-emerald-500 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => openPicker(repDateRef)}
                      title="Open calendar"
                      className="absolute right-1.5 p-1 rounded text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      ref={repTimeRef}
                      type="time"
                      value={repTime}
                      onChange={(e) => setRepTime(e.target.value)}
                      onClick={() => openPicker(repTimeRef)}
                      className="w-full rounded-lg border border-emerald-300 bg-white pl-2.5 pr-8 py-1.5 text-[11px] outline-none focus:border-emerald-500 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => openPicker(repTimeRef)}
                      title="Open clock"
                      className="absolute right-1.5 p-1 rounded text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Location with Map Pin */}
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Location
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Enter location"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowMapPicker(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-2 text-xs font-semibold cursor-pointer shrink-0"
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
                Description / Notes
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter notes"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 resize-none"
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
          if (category && !items.includes(category)) setCategory('');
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
