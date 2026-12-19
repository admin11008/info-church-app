import { useState } from 'react';
import { Crosshair, ExternalLink, Loader2, MapPin, Search, X } from 'lucide-react';
import { buildMapsSearchUrl } from '../utils/format';

interface LocationPickerModalProps {
  open: boolean;
  initialLocation: string;
  initialUrl?: string | null;
  onSelect: (location: string, locationUrl: string | null) => void;
  onClose: () => void;
}

export function LocationPickerModal({
  open,
  initialLocation,
  initialUrl,
  onSelect,
  onClose,
}: LocationPickerModalProps) {
  const [label, setLabel] = useState(initialLocation || '');
  const [mapUrl, setMapUrl] = useState(initialUrl || '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleGpsPin = () => {
    if (!navigator.geolocation) {
      setError('GPS location is not supported on this device.');
      return;
    }
    setError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        const gMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
        setMapUrl(gMapsUrl);

        // Best-effort reverse geocode label via Nominatim (OpenStreetMap)
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
          );
          if (resp.ok) {
            const data = await resp.json();
            const shortName =
              data.name ||
              data.address?.suburb ||
              data.address?.town ||
              data.address?.city ||
              data.address?.village ||
              data.display_name?.split(',').slice(0, 2).join(', ');
            if (shortName && !label.trim()) setLabel(shortName);
            else if (data.display_name) setLabel(data.display_name.split(',').slice(0, 3).join(', '));
          } else if (!label.trim()) {
            setLabel(`${lat}, ${lng}`);
          }
        } catch {
          if (!label.trim()) setLabel(`${lat}, ${lng}`);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setError('Could not read GPS location. Please allow location permission or paste a Google Maps link.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleApply = () => {
    const finalLabel = label.trim() || (coords ? `${coords.lat}, ${coords.lng}` : '');
    const finalUrl = mapUrl.trim() || (finalLabel ? buildMapsSearchUrl(finalLabel) : null);
    onSelect(finalLabel, finalUrl);
    onClose();
  };

  const embedSrc = coords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords.lng - 0.01},${coords.lat - 0.008},${coords.lng + 0.01},${coords.lat + 0.008}&layer=mapnik&marker=${coords.lat},${coords.lng}`
    : null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Pin Map Location</h3>
              <p className="text-[11px] text-slate-500">Type place, use GPS pin, or paste Maps link</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleGpsPin}
              disabled={locating}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-2.5 px-3 text-xs font-semibold cursor-pointer"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              Use Current GPS Pin
            </button>
            <a
              href={buildMapsSearchUrl(label.trim() || 'India')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 py-2.5 px-3 text-xs font-semibold"
            >
              <Search className="w-3.5 h-3.5" />
              Google Maps
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
          </div>

          {embedSrc && (
            <div className="rounded-xl overflow-hidden border border-slate-200 h-44 bg-slate-100">
              <iframe
                title="Pinned location preview"
                src={embedSrc}
                className="w-full h-full border-0"
                loading="lazy"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Location Name / Address
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Nellore Main Church, Fellowship Hall"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs sm:text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Google Maps Pin URL (Optional)
            </label>
            <input
              type="url"
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
              placeholder="https://maps.google.com/..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs outline-none focus:border-blue-600"
            />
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
              type="button"
              onClick={handleApply}
              className="rounded-xl bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Set Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
