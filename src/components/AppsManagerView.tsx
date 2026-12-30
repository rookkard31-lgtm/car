import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {DEBLOAT_COMMANDS, DEFAULT_BOOT_EMBLEM} from '../data/defaults';
import type {AppIconKey, BootSettings, LauncherApp} from '../types/launcher';
import {
  listInstalledApps,
  type InstalledAndroidApp,
  type NativeCapabilities,
} from '../utils/nativeBridge';
import {ApkBuilderCard} from './ApkBuilderCard';
import {AppIcon} from './AppIcon';

interface AppsManagerViewProps {
  apps: LauncherApp[];
  boot: BootSettings;
  nativeCaps: NativeCapabilities;
  onUpdateApps: (apps: LauncherApp[]) => void;
  onUpdateBoot: (patch: Partial<BootSettings>) => void;
  onPreviewBoot: () => void;
  onOpenDefaultLauncher: () => void;
  onOpenSystemSettings: () => void;
  onLaunchInstalledApp: (pkg: string, label: string) => void;
  getStorageUsageBytes: () => number;
  onClearCaches: () => Promise<number>;
  onResetDefaults: () => void;
  onExportBackup: () => string;
  onImportBackup: (text: string) => boolean;
}

export function AppsManagerView({
  apps,
  boot,
  nativeCaps,
  onUpdateApps,
  onUpdateBoot,
  onPreviewBoot,
  onOpenDefaultLauncher,
  onOpenSystemSettings,
  onLaunchInstalledApp,
  getStorageUsageBytes,
  onClearCaches,
  onResetDefaults,
  onExportBackup,
  onImportBackup,
}: AppsManagerViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newIcon, setNewIcon] = useState<AppIconKey>('compass');
  const [installedApps, setInstalledApps] = useState<InstalledAndroidApp[]>([]);
  const [scanningApps, setScanningApps] = useState(false);

  const handleScanInstalledApps = async () => {
    setScanningApps(true);
    const list = await listInstalledApps();
    setInstalledApps(list);
    setScanningApps(false);
  };

  const handlePinInstalledApp = (pkg: InstalledAndroidApp) => {
    if (apps.some((a) => a.packageName === pkg.packageName)) return;
    const pinned: LauncherApp = {
      id: `android-${pkg.packageName}`,
      name: pkg.label,
      subtitle: pkg.packageName,
      icon: 'compass',
      actionType: 'intent',
      target: `intent://launch#Intent;package=${pkg.packageName};end`,
      packageName: pkg.packageName,
      enabled: true,
    };
    onUpdateApps([...apps, pinned]);
    setCacheMessage(`ปักหมุด ${pkg.label} ขึ้นหน้าหลักแล้ว`);
    window.setTimeout(() => setCacheMessage(null), 2600);
  };

  const storageBytes = useMemo(() => getStorageUsageBytes(), [getStorageUsageBytes, apps]);
  const storageKB = (storageBytes / 1024).toFixed(2);

  const toggleApp = (id: string) => {
    onUpdateApps(apps.map((a) => (a.id === id ? {...a, enabled: !a.enabled} : a)));
  };

  const removeCustomApp = (id: string) => {
    onUpdateApps(apps.filter((a) => a.id !== id));
  };

  const handleAddApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newTarget.trim()) return;
    const isIntent = newTarget.startsWith('intent://') || newTarget.startsWith('geo:');
    const app: LauncherApp = {
      id: `custom-${Date.now()}`,
      name: newName.trim(),
      subtitle: newSubtitle.trim() || 'ทางลัดแอปเพิ่มเติม',
      icon: newIcon,
      actionType: isIntent ? 'intent' : 'external',
      target: newTarget.trim(),
      enabled: true,
    };
    onUpdateApps([...apps, app]);
    setNewName('');
    setNewSubtitle('');
    setNewTarget('');
  };

  const handleCopy = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleClearCache = async () => {
    const count = await onClearCaches();
    setCacheMessage(
      count > 0
        ? `ล้างแคชระบบเรียบร้อยแล้ว (${count} รายการ)`
        : 'ไม่มีไฟล์แคชค้างอยู่ในเบราว์เซอร์',
    );
    window.setTimeout(() => setCacheMessage(null), 3500);
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([onExportBackup()], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vanguard-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = onImportBackup(text);
    setCacheMessage(ok ? 'กู้คืนการตั้งค่าเรียบร้อยแล้ว' : 'ไฟล์สำรองไม่ถูกต้อง');
    window.setTimeout(() => setCacheMessage(null), 3500);
    e.target.value = '';
  };

  const handleUploadBootLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setCacheMessage('ไฟล์รูปใหญ่เกินไป (แนะนำไม่เกิน 1.5 MB)');
      window.setTimeout(() => setCacheMessage(null), 3500);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateBoot({customLogoDataUrl: reader.result});
        setCacheMessage('อัปโหลดโลโก้เปิดเครื่องเรียบร้อยแล้ว');
        window.setTimeout(() => setCacheMessage(null), 3000);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto">
      {/* LEFT: App Visibility & Custom Android Shortcut */}
      <div className="lg:col-span-6 flex flex-col gap-5">
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#ECEEF0]">แอปที่แสดงบนหน้าหลัก (ไร้ขยะ ไร้โฆษณา)</h2>
            <p className="text-xs text-[#939CA5] mt-1">
              ซ่อนแอปที่ไม่ใช้เพื่อลดสิ่งรบกวนสายตาขณะขับรถ แสดงสูงสุด 8 แอปแรกบนหน้าหลัก
            </p>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {apps.map((app) => (
              <div key={app.id} className="flex items-center justify-between py-3 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#1B2025] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <AppIcon icon={app.icon} className="w-5 h-5 tac-accent-text" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#ECEEF0] truncate">{app.name}</div>
                    <div className="text-xs text-[#66707A] truncate">{app.subtitle}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleApp(app.id)}
                    className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                      app.enabled
                        ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                        : 'bg-[#1B2025] border-white/[0.08] text-[#939CA5]'
                    }`}
                  >
                    {app.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {app.enabled ? 'แสดง' : 'ซ่อน'}
                  </button>
                  {!app.isCore && (
                    <button
                      type="button"
                      onClick={() => removeCustomApp(app.id)}
                      aria-label={`ลบ ${app.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#66707A] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add Custom Shortcut */}
        <form onSubmit={handleAddApp} className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 tac-accent-text" />
            <h3 className="text-sm font-semibold text-[#ECEEF0]">เพิ่มทางลัดแอป / เว็บไซต์</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ชื่อแอป เช่น กล้องถอย, FM Radio"
              className="min-h-[44px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
              required
            />
            <input
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="คำอธิบายสั้นๆ"
              className="min-h-[44px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="URL หรือ intent://launch#Intent;package=...;end"
              className="sm:col-span-2 min-h-[44px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-xs font-mono text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
              required
            />
            <select
              value={newIcon}
              onChange={(e) => setNewIcon(e.target.value as AppIconKey)}
              className="min-h-[44px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0]"
            >
              <option value="compass">เข็มทิศ</option>
              <option value="radio">วิทยุ</option>
              <option value="phone">โทรศัพท์</option>
              <option value="settings">ตั้งค่า</option>
              <option value="carplay">เชื่อมต่อ</option>
              <option value="ytmusic">เพลง</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-lg tac-accent-bg text-[#0B0D0F] text-sm font-semibold cursor-pointer"
          >
            เพิ่มเข้าหน้าหลัก
          </button>
        </form>

        {/* Real Installed Android Head Unit Apps & Default Home Launcher */}
        <section className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#ECEEF0] flex items-center gap-2">
                <Smartphone className="w-4 h-4 tac-accent-text shrink-0" />
                แอปจริงที่ติดตั้งในจอแอนดรอย
              </h3>
              <p className="text-xs text-[#939CA5] mt-0.5 leading-relaxed">
                {nativeCaps.isNative
                  ? 'สแกนแอปในจอรถเพื่อกดเปิดตรงหรือปักหมุดขึ้นหน้าหลัก Vanguard'
                  : 'เมื่อติดตั้งเป็น .APK จะดึงรายชื่อแอปจริงในจอรถและตั้งเป็นหน้าโฮมเริ่มต้นได้จากที่นี่'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!nativeCaps.isNative || scanningApps}
              onClick={() => void handleScanInstalledApps()}
              className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border tac-accent-border text-xs font-medium tac-accent-text flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanningApps ? 'animate-spin' : ''}`} />
              สแกนแอปในเครื่อง
            </button>
            <button
              type="button"
              disabled={!nativeCaps.isNative}
              onClick={onOpenDefaultLauncher}
              className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 tac-accent-text" />
              {nativeCaps.isDefaultLauncher ? 'เป็นหน้าโฮมแล้ว' : 'ตั้งเป็นหน้าโฮม'}
            </button>
            <button
              type="button"
              disabled={!nativeCaps.isNative}
              onClick={onOpenSystemSettings}
              className="min-h-[42px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              ตั้งค่า Android
            </button>
          </div>

          {installedApps.length > 0 && (
            <div className="max-h-64 overflow-y-auto divide-y divide-white/[0.06] rounded-lg bg-[#0B0D0F] border border-white/[0.06] px-3">
              {installedApps.map((pkg) => {
                const pinned = apps.some((a) => a.packageName === pkg.packageName);
                return (
                  <div key={pkg.packageName} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#ECEEF0] truncate">{pkg.label}</div>
                      <div className="text-[10px] font-mono text-[#66707A] truncate">
                        {pkg.packageName}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLaunchInstalledApp(pkg.packageName, pkg.label)}
                        aria-label={`เปิด ${pkg.label}`}
                        className="min-h-[34px] px-2.5 rounded-md bg-[#1B2025] border border-white/10 text-[11px] text-[#ECEEF0] flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        เปิด
                      </button>
                      <button
                        type="button"
                        disabled={pinned}
                        onClick={() => handlePinInstalledApp(pkg)}
                        className="min-h-[34px] px-2.5 rounded-md border text-[11px] font-medium disabled:opacity-50 tac-accent-soft-bg tac-accent-border tac-accent-text cursor-pointer"
                      >
                        {pinned ? 'ปักแล้ว' : 'ปักหมุด'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* RIGHT: APK Builder + Boot Logo Settings + Real Cache Manager + Backup + Verified Android ADB Debloat Guide */}
      <div className="lg:col-span-6 flex flex-col gap-5">
        <ApkBuilderCard />

        {/* Boot Logo Configuration */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#ECEEF0]">โลโก้ตอนเปิดเครื่อง (Boot Logo)</h3>
              <p className="text-xs text-[#939CA5] mt-0.5">
                แสดงโลโก้รถยนต์สั้นๆ ตอนเปิดลันเชอร์ สามารถใช้โลโก้ Vanguard หรืออัปโหลดรูปรถของคุณเองได้
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateBoot({enabled: !boot.enabled})}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-medium shrink-0 cursor-pointer ${
                boot.enabled
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/10 text-[#939CA5]'
              }`}
            >
              {boot.enabled ? 'เปิดใช้' : 'ปิด'}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl bg-[#060708] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={boot.customLogoDataUrl || DEFAULT_BOOT_EMBLEM}
                alt="ตัวอย่างโลโก้เปิดเครื่อง"
                referrerPolicy="no-referrer"
                className={`w-full h-full object-contain ${!boot.customLogoDataUrl ? 'mix-blend-lighten' : ''}`}
              />
            </div>

            <div className="flex-1 grid grid-cols-1 gap-2">
              <input
                type="text"
                value={boot.title}
                onChange={(e) => onUpdateBoot({title: e.target.value})}
                placeholder="ชื่อแสดงใต้โลโก้ เช่น VANGUARD หรือรุ่นรถ"
                className="min-h-[40px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
              />
              <input
                type="text"
                value={boot.subtitle}
                onChange={(e) => onUpdateBoot({subtitle: e.target.value})}
                placeholder="ข้อความย่อย เช่น ระบบควบคุมหน้าจอรถยนต์"
                className="min-h-[40px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-xs text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#939CA5]">ระยะเวลาแสดงโลโก้</span>
              <span className="font-mono text-[#ECEEF0] tabular-nums">{(boot.durationMs / 1000).toFixed(1)} วินาที</span>
            </div>
            <input
              type="range"
              min={1200}
              max={3500}
              step={200}
              value={boot.durationMs}
              onChange={(e) => onUpdateBoot({durationMs: Number(e.target.value)})}
              className="tac-slider w-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onPreviewBoot}
              className="min-h-[44px] px-3 rounded-lg tac-accent-bg text-[#0B0D0F] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              ทดสอบเปิดเครื่อง
            </button>

            <label className="min-h-[44px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5 tac-accent-text" />
              อัปโหลดโลโก้เอง
              <input type="file" accept="image/*" onChange={handleUploadBootLogo} className="hidden" />
            </label>

            <button
              type="button"
              onClick={() => onUpdateBoot({customLogoDataUrl: null, title: 'VANGUARD', subtitle: 'ระบบควบคุมหน้าจอรถยนต์'})}
              className="min-h-[44px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#939CA5] hover:text-[#ECEEF0] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ใช้โลโก้เดิม
            </button>
          </div>
        </div>

        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#ECEEF0]">ล้างแคชและสำรองข้อมูล</h3>
              <p className="text-xs text-[#939CA5] mt-0.5 font-mono tabular-nums">
                พื้นที่ตั้งค่าที่ใช้จริง: {storageKB} KB (เบาและเปิดติดทันที)
              </p>
            </div>
          </div>

          {cacheMessage && (
            <div className="text-xs tac-accent-text bg-[#1B2025] border tac-accent-border rounded-lg px-3.5 py-2.5">
              {cacheMessage}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => void handleClearCache()}
              className="min-h-[46px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 cursor-pointer"
            >
              ล้างแคชเว็บ
            </button>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="min-h-[46px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              สำรองค่า
            </button>
            <label className="min-h-[46px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              นำเข้าค่า
              <input type="file" accept="application/json" onChange={(e) => void handleRestoreFile(e)} className="hidden" />
            </label>
            <button
              type="button"
              onClick={onResetDefaults}
              className="min-h-[46px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#939CA5] hover:text-[#ECEEF0] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ค่าเริ่มต้น
            </button>
          </div>
        </div>

        {/* Verified ADB Debloat Commands for real Android Head Units */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#ECEEF0]">คำสั่ง ADB ลบแอปขยะและโฆษณาในจอแอนดรอยจริง</h3>
            <p className="text-xs text-[#939CA5] mt-1 leading-relaxed">
              คัดลอกไปรันผ่านคอมพิวเตอร์ที่ต่อ USB / Wi-Fi Debugging กับจอรถยนต์ เพื่อถอนแอปโฆษณาและปิดแอนิเมชันให้จอเร็วขึ้นถาวรโดยไม่ต้องรูท
            </p>
          </div>

          <div className="space-y-2.5">
            {DEBLOAT_COMMANDS.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#0B0D0F] border border-white/[0.06] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-[#ECEEF0]">{item.label}</div>
                    <div className="text-xs text-[#939CA5] mt-0.5">{item.impact}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item.id, item.command)}
                    className="min-h-[36px] px-3 rounded-md bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 tac-accent-text" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        คัดลอก
                      </>
                    )}
                  </button>
                </div>
                <div className="font-mono text-[11px] text-[#939CA5] break-all select-all">
                  {item.command}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
