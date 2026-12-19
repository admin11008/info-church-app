import { Download, Share, PlusSquare, CheckCircle2, X, Smartphone, Zap, Radio } from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  canNativeInstall: boolean;
  isIOS: boolean;
  isInstalled: boolean;
  onInstall: () => void;
  onClose: () => void;
}

export function InstallAppModal({
  open,
  canNativeInstall,
  isIOS,
  isInstalled,
  onInstall,
  onClose,
}: InstallAppModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200/80 overflow-hidden animate-scale-in">
        {/* Top brand header */}
        <div className="relative bg-gradient-to-br from-[#172d75] via-[#1e3a8a] to-[#2563eb] px-6 pt-7 pb-8 text-white text-center">
          <button
            onClick={onClose}
            aria-label="Close install popup"
            className="absolute top-3.5 right-3.5 rounded-full p-2 text-white/75 hover:text-white hover:bg-white/15 transition"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="mx-auto w-22 h-22 rounded-[22px] overflow-hidden shadow-xl ring-4 ring-white/20 mb-4">
            <img
              src="/icon-192.png"
              alt="Info App Icon"
              className="w-full h-full object-cover"
            />
          </div>

          <h2 id="install-app-title" className="font-display text-2xl font-extrabold tracking-tight">
            Install Info App
          </h2>
          <p className="mt-1.5 text-sm text-blue-100/95 max-w-xs mx-auto">
            Add <span className="font-semibold text-white">Info</span> to your home screen for one-tap access to live church event counts.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {isInstalled ? (
            <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-900">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">Already Installed</p>
                <p className="text-emerald-700/90">You are using the Info app.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-2xl bg-slate-50 border border-slate-100 px-2 py-3">
                  <Smartphone className="w-4 h-4 text-blue-700 mx-auto mb-1" />
                  <p className="text-[11px] font-semibold text-slate-700">Home Icon</p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-100 px-2 py-3">
                  <Radio className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                  <p className="text-[11px] font-semibold text-slate-700">Live Sync</p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-100 px-2 py-3">
                  <Zap className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                  <p className="text-[11px] font-semibold text-slate-700">Instant Open</p>
                </div>
              </div>

              {isIOS && !canNativeInstall ? (
                <div className="rounded-2xl bg-blue-50/70 border border-blue-200/70 p-4 space-y-2.5 text-sm text-slate-700">
                  <p className="font-semibold text-blue-950">How to install on iPhone / iPad:</p>
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span className="flex items-center gap-1 flex-wrap">
                      Tap the <Share className="w-4 h-4 text-blue-700 inline" /> <strong>Share</strong> button in Safari.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span className="flex items-center gap-1 flex-wrap">
                      Tap <PlusSquare className="w-4 h-4 text-blue-700 inline" /> <strong>Add to Home Screen</strong>.
                    </span>
                  </div>
                </div>
              ) : !canNativeInstall ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
                  Open your browser menu (<strong>⋮</strong> or address bar icon) and select{' '}
                  <strong className="text-slate-900">Install App</strong> or{' '}
                  <strong className="text-slate-900">Add to Home screen</strong>.
                </div>
              ) : null}

              <div className="flex flex-col sm:flex-row gap-2.5">
                {canNativeInstall ? (
                  <button
                    onClick={onInstall}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] text-white font-semibold py-3.5 px-5 shadow-lg shadow-blue-900/20 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Install App
                  </button>
                ) : (
                  <button
                    onClick={onClose}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] text-white font-semibold py-3.5 px-5 shadow-lg shadow-blue-900/20 transition cursor-pointer"
                  >
                    Got It
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="sm:w-auto rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium py-3.5 px-5 transition cursor-pointer"
                >
                  Not Now
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
