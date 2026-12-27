import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { assetUrl } from '../lib/assetUrl';

interface PWAInstallButtonProps {
  variant?: 'default' | 'subtle';
}

export function PWAInstallButton({ variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'subtle'
      ? 'px-3.5 py-2 rounded-lg bg-white/5 border border-white/12 text-xs text-[#cbd5e1] hover:text-[#f4efe6] hover:border-[#d4a24c]/45 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0'
      : 'px-4 py-2.5 rounded-lg bg-[#192437] border border-[#e09f45]/40 text-xs font-semibold text-[#f2be6b] hover:bg-[#e09f45] hover:text-[#05070e] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" />
        ) : (
          <Smartphone className="w-3.5 h-3.5" />
        )}
        <span>{isInstallable ? 'Install App' : 'Add to Home Screen'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#05070e]/85 backdrop-blur-sm">
          <div className="max-w-sm w-full rounded-2xl bg-[#121a28] border border-[#e09f45]/35 p-6 shadow-2xl text-left">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src={assetUrl('apple-touch-icon.png')}
                  alt="Black Hole Incremental home screen icon"
                  className="w-12 h-12 rounded-xl border border-white/15 shrink-0"
                />
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#f4efe6] leading-tight">
                    Add to Home Screen
                  </h3>
                  <p className="text-xs text-[#98a4b8]">Black Hole Incremental</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg bg-white/5 text-[#9aa4b5] hover:text-[#f4efe6] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#cbd5e1] leading-relaxed mb-5 list-decimal list-inside">
                <li>
                  Tap the <strong className="text-[#f4efe6] inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 text-[#59c0e6]" /></strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#f4efe6]">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-[#f2be6b]">Add</strong> to launch with the black hole icon.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#cbd5e1] leading-relaxed mb-5 list-decimal list-inside">
                <li>
                  Open your browser menu (three dots or Share icon).
                </li>
                <li>
                  Choose <strong className="text-[#f4efe6]">Install app</strong> or <strong className="text-[#f4efe6]">Add to Home screen</strong>.
                </li>
                <li>
                  Launch straight into the game with the custom black hole icon.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#d4a24c] text-[#05070e] text-sm font-semibold hover:bg-[#e8be6c] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
