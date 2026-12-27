import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg bg-[#121a28]/95 border border-[#e09f45]/45 px-3.5 py-2 text-xs font-medium text-[#f2be6b] shadow-xl backdrop-blur-sm">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode · Saving locally</span>
    </div>
  );
}
