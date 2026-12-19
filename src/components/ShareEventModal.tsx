import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Share2, X, QrCode, Link2 } from 'lucide-react';
import type { ChurchEvent, SubPage } from '../types';
import { buildEventShareUrl } from '../utils/format';

interface ShareEventModalProps {
  event: ChurchEvent | null;
  subPage?: SubPage | null;
  onClose: () => void;
}

export function ShareEventModal({ event, subPage, onClose }: ShareEventModalProps) {
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement>(null);

  if (!event) return null;

  const isSub = !!subPage;
  const shareUrl = buildEventShareUrl(event.id, subPage?.id || null);
  const displayTitle = subPage ? `${event.title} › ${subPage.title}` : event.title;
  const code = subPage?.shareCode || event.shareCode || event.id.slice(0, 6).toUpperCase();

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
          title: `${displayTitle} — Info`,
          text: `Join live counting for "${displayTitle}" on Info. Sign in and your Incharge row will be added automatically.`,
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
      ctx.font = 'bold 32px Inter, sans-serif';
      ctx.textAlign = 'center';
      const title = displayTitle.length > 36 ? displayTitle.slice(0, 36) + '…' : displayTitle;
      ctx.fillText(title, size / 2, size - 35);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '600 22px Inter, sans-serif';
      ctx.fillText(
        isSub ? 'Sub Page QR • Scan with Info App' : 'Scan with Info App • Sign in required',
        size / 2,
        size + 15
      );
      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px Inter, sans-serif';
      ctx.fillText(`Code: ${code}`, size / 2, size + 58);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `info-qr-${displayTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'event'}.png`;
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
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900">
                {isSub ? 'Share Sub Page' : 'Share Main Page'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{displayTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-blue-50/70 to-slate-50 border border-slate-200/80 p-4">
            <div ref={qrWrapRef} className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
              <QRCodeSVG
                value={shareUrl}
                size={180}
                level="H"
                fgColor="#0f235c"
                imageSettings={{
                  src: '/icon-192.png',
                  height: 32,
                  width: 32,
                  excavate: true,
                }}
              />
            </div>
            <p className="mt-2.5 text-xs font-semibold text-slate-700">
              Code:{' '}
              <span className="font-mono tracking-wider text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-md">
                {code}
              </span>
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 text-center max-w-xs leading-snug">
              {isSub
                ? `Recipients who open this QR/link will see "${event.title}" with ONLY "${subPage?.title}" sub page, and are added as Incharge automatically.`
                : 'Recipients who log in are automatically added as Incharge inside this page.'}
            </p>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
              <Link2 className="w-3.5 h-3.5" />
              Direct Link
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 font-mono outline-none"
              />
              <button
                onClick={handleCopy}
                className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer shrink-0 ${
                  copied ? 'bg-emerald-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleDownloadQr}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2 px-3 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download QR
            </button>
            <button
              onClick={handleNativeShare}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 py-2 px-3 text-xs font-semibold text-white cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
