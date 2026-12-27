import { ExternalLink } from 'lucide-react';
import { assetUrl } from '../lib/assetUrl';
import { BlackHoleCanvas } from './BlackHoleCanvas';
import { PWAInstallButton } from './PWAInstallButton';

interface PreviewLauncherProps {
  launchUrl: string;
  onPlayInline: () => void;
}

export function PreviewLauncher({ launchUrl, onPlayInline }: PreviewLauncherProps) {
  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-center bg-[#05070e] text-[#f4efe6] overflow-hidden p-6">
      {/* Deep-space backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src={assetUrl('src/assets/images/star_map_bg_1798382582221.jpg')}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 space-starfield" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05070e]/70 via-[#05070e]/45 to-[#05070e]/85" />
      </div>

      {/* Centered Black Hole + Primary Action */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md">
        <div className="mb-3">
          <BlackHoleCanvas growth={0.62} isBoosted={false} hasCometBuff={false} size={236} />
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-wide text-[#f4efe6] mb-3">
          Black Hole Incremental
        </h1>

        <a
          href={launchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 px-8 py-4 rounded-xl bg-[#e09f45] text-[#05070e] font-semibold text-base inline-flex items-center gap-2.5 shadow-[0_0_36px_rgba(224,159,69,0.4)] hover:bg-[#f2be6b] hover:scale-[1.02] active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <span>Open in Browser Tab</span>
          <ExternalLink className="w-4.5 h-4.5" />
        </a>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <PWAInstallButton variant="subtle" />
          <button
            type="button"
            onClick={onPlayInline}
            className="text-xs text-[#7f8ba1] hover:text-[#cbd5e1] transition-colors underline underline-offset-4 px-2 py-2"
          >
            Play inside preview instead
          </button>
        </div>
      </div>
    </div>
  );
}
