import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Share2, X, QrCode, Link2, FolderKanban } from 'lucide-react';
import type { ChurchEvent, SubPage } from '../types';
import { buildEventShareUrl } from '../utils/format';

interface ShareEventModalProps {
  event: ChurchEvent | null;
  subPage?: SubPage | null;
  allSubPages?: SubPage[];
  onClose: () => void;
}

export function ShareEventModal({
  event,
  subPage,
  allSubPages = [],
  onClose,
}: ShareEventModalProps) {
  const [selectedSubId, setSelectedSubId] = useState<string | null>(subPage?.id || null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const qrWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedSubId(subPage?.id || null);
  }, [event?.id, subPage?.id]);

  if (!event) return null;

  const activeSub = selectedSubId
    ? allSubPages.find((s) => s.id === selectedSubId) ||
      (subPage?.id === selectedSubId ? subPage : null)
    : null;

  const isSub = !!activeSub;
  const shareUrl = buildEventShareUrl(event.id, activeSub?.id || null);
  const displayTitle = activeSub
    ? `${event.title} › ${activeSub.title}`
    : `${event.title} (Main Page)`;
  const code = activeSub
    ? activeSub.shareCode || activeSub.id.slice(0, 6).toUpperCase()
    : event.shareCode || event.id.slice(0, 6).toUpperCase();

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const input = document.createElement('input');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${displayTitle} — Info`,
          text: isSub
            ? `Join "${displayTitle}" sub page on Info. Sign in and your Incharge row will be added automatically.`
            : `Open "${event.title}" Main Page overview on Info.`,
          url: shareUrl,
        });
      } catch {
        // cancelled
      }
    } else {
      handleCopyText(shareUrl, 'active');
    }
  };

  const handleDownloadQr = () => {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const size = 900;
    canvas.width = size;
    canvas.height = size + 170;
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
      ctx.fillStyle = isSub ? '#4338ca' : '#1e3a8a';
      ctx.font = '600 22px Inter, sans-serif';
      ctx.fillText(
        isSub ? `Sub Page QR: ${activeSub?.title}` : 'Main Page QR • All Sub Pages Overview',
        size / 2,
        size + 16
      );
      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px Inter, sans-serif';
      ctx.fillText(`Code: ${code}`, size / 2, size + 58);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `info-qr-${displayTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 34) || 'event'}.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isSub ? 'bg-indigo-50 text-indigo-700' : 'bg-blue-50 text-blue-700'
              }`}
            >
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900">
                {isSub ? `Sub Page QR — ${activeSub?.title}` : 'Main Page QR & Links'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{event.title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto custom-scroll">
          {allSubPages.length > 0 && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                <FolderKanban className="w-3 h-3" />
                Select Page Link / QR
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSubId(null)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    !selectedSubId
                      ? 'bg-[#0f235c] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Main Page
                </button>
                {allSubPages.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedSubId(sp.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      selectedSubId === sp.id
                        ? 'bg-indigo-700 text-white shadow-sm'
                        : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100 border border-indigo-100'
                    }`}
                  >
                    {sp.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            className={`flex flex-col items-center rounded-2xl border p-4 ${
              isSub
                ? 'bg-gradient-to-b from-indigo-50/70 to-slate-50 border-indigo-200/80'
                : 'bg-gradient-to-b from-blue-50/70 to-slate-50 border-blue-200/80'
            }`}
          >
            <div ref={qrWrapRef} className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
              <QRCodeSVG
                value={shareUrl}
                size={180}
                level="H"
                fgColor={isSub ? '#312e81' : '#0f235c'}
                imageSettings={{
                  src: '/icon-192.png',
                  height: 32,
                  width: 32,
                  excavate: true,
                }}
              />
            </div>
            <p className="mt-2.5 text-xs font-semibold text-slate-700">
              {isSub ? 'Sub Page Code: ' : 'Main Page Code: '}
              <span
                className={`font-mono tracking-wider px-2 py-0.5 rounded-md ${
                  isSub ? 'text-indigo-900 bg-indigo-100' : 'text-blue-900 bg-blue-100'
                }`}
              >
                {code}
              </span>
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 text-center max-w-xs leading-snug">
              {isSub
                ? `Opening this link/QR shows "${event.title}" with ONLY "${activeSub?.title}" sub page, and auto-adds them as Incharge.`
                : 'Opening this Main Page link/QR shows the read-only combined overview of ALL sub pages.'}
            </p>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
              <Link2 className="w-3.5 h-3.5" />
              {isSub ? `${activeSub?.title} Link` : 'Main Page Link'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 font-mono outline-none"
              />
              <button
                onClick={() => handleCopyText(shareUrl, 'active')}
                className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer shrink-0 ${
                  copiedKey === 'active'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {copiedKey === 'active' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey === 'active' ? 'Copied' : 'Copy'}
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-xs font-semibold text-white cursor-pointer ${
                isSub ? 'bg-indigo-700 hover:bg-indigo-800' : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Link
            </button>
          </div>

          {allSubPages.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-1.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                All Separate Links ({allSubPages.length + 1})
              </p>
              <div className="space-y-1 max-h-40 overflow-y-auto custom-scroll pr-0.5">
                {[
                  {
                    id: 'main',
                    label: 'Main Page (Overview)',
                    url: buildEventShareUrl(event.id, null),
                    subId: null as string | null,
                  },
                  ...allSubPages.map((sp) => ({
                    id: sp.id,
                    label: sp.title,
                    url: buildEventShareUrl(event.id, sp.id),
                    subId: sp.id,
                  })),
                ].map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                      (selectedSubId || 'main') === item.id
                        ? 'bg-blue-50/80 border-blue-200'
                        : 'bg-slate-50 border-slate-200/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSubId(item.subId)}
                      className="font-semibold text-slate-800 hover:text-blue-700 truncate text-left cursor-pointer"
                    >
                      {item.label}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedSubId(item.subId)}
                        className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        QR
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText(item.url, item.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                          copiedKey === item.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-700'
                        }`}
                      >
                        {copiedKey === item.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
