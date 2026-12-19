import type { Timestamp } from 'firebase/firestore';

export function getShortName(fullName: string | null | undefined, email?: string | null): string {
  const source = (fullName || '').trim() || (email ? email.split('@')[0] : 'User');
  const parts = source.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 14);
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

export function getInitials(name: string | null | undefined, email?: string | null): string {
  const source = (name || '').trim() || (email ? email.split('@')[0] : 'U');
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts as unknown as string);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function formatFullDate(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts as unknown as string);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function formatEventDate(dateStr?: string): string {
  if (!dateStr) return 'No date';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, (m || 1) - 1, d || 1);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildEventShareUrl(eventId: string, subPageId?: string | null): string {
  const base = `${window.location.origin}/event/${encodeURIComponent(eventId)}`;
  return subPageId ? `${base}/sub/${encodeURIComponent(subPageId)}` : base;
}

export function parseShareRoute(raw: string): { eventId: string; subPageId: string | null } | null {
  const text = raw.trim();
  if (!text) return null;
  const subMatch = text.match(/\/event\/([^/?#]+)\/sub\/([^/?#]+)/);
  if (subMatch) {
    return {
      eventId: decodeURIComponent(subMatch[1]),
      subPageId: decodeURIComponent(subMatch[2]),
    };
  }
  const evMatch = text.match(/\/event\/([^/?#]+)/);
  if (evMatch) {
    return {
      eventId: decodeURIComponent(evMatch[1]),
      subPageId: null,
    };
  }
  const cleaned = text.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned ? { eventId: cleaned, subPageId: null } : null;
}

export function buildMapsSearchUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}
