import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'info_install_popup_dismissed_session';

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error Safari iOS standalone check
      window.navigator.standalone === true;

    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    setIsIOS(ios);

    if (standalone) return;

    // Show the Install App popup immediately upon opening the web app (unless dismissed this session)
    const dismissed = sessionStorage.getItem(DISMISS_KEY) === '1';
    if (!dismissed) {
      const timer = setTimeout(() => setShowPopup(true), 250);
      const onBeforeInstall = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e as BeforeInstallPromptEvent);
        setShowPopup(true);
      };
      const onInstalled = () => {
        setIsInstalled(true);
        setDeferredPrompt(null);
        setShowPopup(false);
      };
      window.addEventListener('beforeinstallprompt', onBeforeInstall);
      window.addEventListener('appinstalled', onInstalled);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onInstalled);
      };
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowPopup(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setShowPopup(false);
      }
      setDeferredPrompt(null);
      return 'prompted';
    }
    setShowPopup(true);
    return 'instructions';
  }, [deferredPrompt]);

  const dismissPopup = useCallback(() => {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setShowPopup(false);
  }, []);

  const openPopup = useCallback(() => {
    setShowPopup(true);
  }, []);

  return {
    canNativeInstall: !!deferredPrompt,
    isInstalled,
    isIOS,
    showPopup,
    triggerInstall,
    dismissPopup,
    openPopup,
  };
}
