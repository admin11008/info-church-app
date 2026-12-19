import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Share2, X, QrCode, Link2 } from 'lucide-react';
import type { ChurchEvent } from '../types';
import { buildEventShareUrl } from '../utils/format';

interface ShareEventModalProps {
  event: ChurchEvent | null;
  onClose: () => void;
}

export function ShareEventModal({ event, onClose }: ShareEventModalProps) {
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement>(null);

  if (!event) return null;

  const shareUrl = buildEventShareUrl(event.id);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${event.title} — Info`,
          text: `Join live counting for "${event.title}" on Info. Sign in to view & add participants.`,
          url: shareUrl,
        });
      } catch {
        // cancelled
      }
    } else {
      handleCopy();
    }
  };

  const handleDownloadQr = () => {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const size = 900;
    canvas.width = size;
    canvas.height = size + 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 90, 60, size - 180, size - 180);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.textAlign = 'center';
      const title = event.title.length > 34 ? event.title.slice(0, 34) + '…' : event.title;
      ctx.fillText(title, size / 2, size - 35);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '600 22px Inter, sans-serif';
      ctx.fillText('Scan with Info App • Sign in required', size / 2, size + 15);
      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px Inter, sans-serif';
      ctx.fillText(`Code: ${event.shareCode || event.id.slice(0, 6).toUpperCase()}`, size / 2, size + 58);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `info-qr-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'event'}.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">Share Event</h3>
              <p className="text-xs text-slate-500 truncate max-w-[230px]">{event.title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* QR Card */}
          <div className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-blue-50/70 to-slate-50 border border-slate-200/80 p-5">
            <div ref={qrWrapRef} className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-100">
              <QRCodeSVG
                value={shareUrl}
                size={196}
                level="H"
                fgColor="#0f235c"
                imageSettings={{
                  src: '/icon-192.png',
                  height: 36,
                  width: 36,
                  excavate: true,
                }}
              />
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-700">
              Event Code:{' '}
              <span className="font-mono tracking-wider text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-md">
                {event.shareCode || event.id.slice(0, 6).toUpperCase()}
              </span>
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 text-center max-w-xs">
              Anyone who opens this link or scans this QR will log in and see this event directly inside their Info app.
            </p>
          </div>

          {/* Share Link Input */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Direct Link
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 font-mono outline-none"
              />
              <button
                onClick={handleCopy}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition cursor-pointer shrink-0 ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleDownloadQr}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 px-4 text-xs font-semibold text-slate-800 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download QR
            </button>
            <button
              onClick={handleNativeShare}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 py-2.5 px-4 text-xs font-semibold text-white transition cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share Link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
