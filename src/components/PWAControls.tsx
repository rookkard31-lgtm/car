import {Download, WifiOff, X} from 'lucide-react';
import {useState} from 'react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="w-full min-h-[48px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#1B2025] border border-white/10 text-sm font-medium text-[#ECEEF0] hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 tac-accent-text" />
        ติดตั้งเป็นแอปหน้าจอรถ
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B2025] border border-white/10 text-sm font-medium text-[#ECEEF0] hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 tac-accent-text" />
          วิธีเพิ่มไปยังหน้าจอโฮม
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[950] flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#14181B] border border-white/12 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#ECEEF0]">ติดตั้งบน iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="ปิด"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#939CA5] hover:text-[#ECEEF0] hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#939CA5]">
                1. แตะปุ่มแชร์ (Share) บนแถบเครื่องมือ Safari
                <br />
                2. เลื่อนลงแล้วเลือก เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-lg tac-accent-bg text-[#0B0D0F] text-sm font-semibold cursor-pointer"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-[850] flex items-center gap-2 rounded-lg bg-[#1B2025] border border-[#E59A24]/40 px-3.5 py-2 text-xs font-medium text-[#ECEEF0]"
    >
      <WifiOff className="w-4 h-4 tac-accent-text shrink-0" />
      <span>โหมดออฟไลน์ · ใช้ข้อมูลแคชในเครื่อง</span>
    </div>
  );
}
