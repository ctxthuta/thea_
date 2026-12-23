import { useEffect, useState } from 'react';
import { PlusSquare, Share, Smartphone } from 'lucide-react';
import { Modal } from '@/components/ui/Primitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isTouchMac = /Macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isTouchMac;
}

export function PwaInstallButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(() => detectStandalone());
  const [isIos] = useState(() => detectIos());
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setIosGuideOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isStandalone || (!deferredPrompt && !isIos)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIos) {
      setIosGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label="Install app to device"
        title="Install Thea app on your phone or desktop"
        className={
          compact
            ? 'inline-flex h-9 items-center gap-1.5 rounded-full border border-hq-brand/45 bg-hq-brand/15 px-3 text-xs font-medium text-hq-brandSoft hover:bg-hq-brand hover:text-white transition-colors'
            : 'inline-flex h-10 items-center gap-2 rounded-full border border-hq-brand/45 bg-hq-brand/15 px-3.5 text-xs font-medium text-hq-brandSoft hover:bg-hq-brand hover:text-white transition-colors'
        }
      >
        <Smartphone className="h-3.5 w-3.5 shrink-0" />
        <span>Install App</span>
      </button>

      <Modal
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title="Install on iPhone or iPad"
        subtitle="Add Thea Solutions to your Home Screen"
        maxWidthClass="max-w-md"
        footer={
          <button
            type="button"
            onClick={() => setIosGuideOpen(false)}
            className="hq-btn-primary h-9 px-5 text-xs"
          >
            Done
          </button>
        }
      >
        <div className="space-y-3 text-sm text-hq-textSecondary">
          <div className="flex items-start gap-3 rounded-xl border border-hq-borderSubtle bg-hq-subtle/70 p-3">
            <Share className="mt-0.5 h-4 w-4 text-hq-brandSoft shrink-0" />
            <p>
              Tap the <strong className="text-hq-textPrimary">Share</strong> button in Safari&apos;s
              bottom or top bar.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-hq-borderSubtle bg-hq-subtle/70 p-3">
            <PlusSquare className="mt-0.5 h-4 w-4 text-hq-brandSoft shrink-0" />
            <p>
              Scroll down and tap <strong className="text-hq-textPrimary">Add to Home Screen</strong>{' '}
              to launch as a standalone mobile app.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
