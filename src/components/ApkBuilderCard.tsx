import {Check, Copy, Download, ExternalLink, Package, Smartphone} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  DEFAULT_APK_OPTIONS,
  generateApkBuildCommand,
  generateCapacitorConfig,
  generateGitHubWorkflowYml,
  getSuggestedApkFilename,
  isValidPackageId,
  type ApkPackageOptions,
} from '../utils/apkConfig';

function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ApkBuilderCard() {
  const [options, setOptions] = useState<ApkPackageOptions>(DEFAULT_APK_OPTIONS);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const packageValid = useMemo(() => isValidPackageId(options.appId), [options.appId]);
  const buildCommand = useMemo(() => generateApkBuildCommand(options), [options]);
  const apkFilename = useMemo(() => getSuggestedApkFilename(options.appName), [options.appName]);
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showFeedback(`คัดลอก${label}เรียบร้อยแล้ว`);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showFeedback('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกจากกล่องข้อความ');
    }
  };

  const handleDownloadWorkflow = () => {
    downloadTextFile('build-apk.yml', generateGitHubWorkflowYml(options), 'text/yaml;charset=utf-8');
    showFeedback('ดาวน์โหลด build-apk.yml แล้ว');
  };

  const handleDownloadCapacitor = () => {
    downloadTextFile(
      'capacitor.config.json',
      generateCapacitorConfig(options),
      'application/json;charset=utf-8',
    );
    showFeedback('ดาวน์โหลด capacitor.config.json แล้ว');
  };

  const toggleOption = (key: 'asHomeLauncher' | 'keepScreenOn' | 'landscapeLock') => {
    setOptions((prev) => ({...prev, [key]: !prev[key]}));
  };

  return (
    <section
      aria-labelledby="apk-builder-heading"
      className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3
            id="apk-builder-heading"
            className="text-sm font-semibold text-[#ECEEF0] flex items-center gap-2"
          >
            <Package className="w-4 h-4 tac-accent-text shrink-0" />
            สร้างไฟล์ .APK สำหรับจอแอนดรอยรถยนต์
          </h3>
          <p className="text-xs text-[#939CA5] mt-1 leading-relaxed">
            เบราว์เซอร์ไม่สามารถคอมไพล์ไฟล์ .APK ได้โดยตรง จึงเตรียมไฟล์ตั้งค่า Capacitor และ
            GitHub Actions ให้บิลด์เป็น{' '}
            <span className="font-mono text-[#ECEEF0] whitespace-nowrap">{apkFilename}</span>{' '}
            พร้อมติดตั้งลงจอรถได้ทันที
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label htmlFor="apk-app-name" className="block text-[11px] font-medium text-[#939CA5]">
            ชื่อแอปบนจอรถ
          </label>
          <input
            id="apk-app-name"
            type="text"
            value={options.appName}
            onChange={(e) => setOptions((prev) => ({...prev, appName: e.target.value}))}
            placeholder="Vanguard"
            className="w-full min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="apk-package-id" className="block text-[11px] font-medium text-[#939CA5]">
            Android Package ID
          </label>
          <input
            id="apk-package-id"
            type="text"
            value={options.appId}
            onChange={(e) => setOptions((prev) => ({...prev, appId: e.target.value}))}
            placeholder="com.vanguard.carlauncher"
            className={`w-full min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border text-xs font-mono text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none ${
              packageValid ? 'border-white/12 focus:border-[#E59A24]' : 'border-[#E5484D]'
            }`}
          />
          {!packageValid && (
            <p className="text-[11px] text-[#FCA5A5]">
              รูปแบบไม่ถูกต้อง เช่น com.vanguard.carlauncher
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {[
          {key: 'asHomeLauncher' as const, label: 'ตั้งเป็น Home Launcher'},
          {key: 'keepScreenOn' as const, label: 'เปิดหน้าจอค้างไว้'},
          {key: 'landscapeLock' as const, label: 'ล็อกหน้าจอแนวนอน'},
        ].map((item) => {
          const active = options[item.key];
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => toggleOption(item.key)}
              className={`min-h-[42px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'tac-accent-soft-bg tac-accent-border tac-accent-text'
                  : 'bg-[#1B2025] border-white/[0.08] text-[#939CA5] hover:text-[#ECEEF0]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className="text-xs tac-accent-text bg-[#1B2025] border tac-accent-border rounded-lg px-3.5 py-2"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleDownloadWorkflow}
          className="min-h-[46px] px-3.5 rounded-lg tac-accent-bg text-[#0B0D0F] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          ดาวน์โหลด GitHub Workflow (.yml)
        </button>

        <button
          type="button"
          onClick={handleDownloadCapacitor}
          className="min-h-[46px] px-3.5 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center justify-center gap-2 cursor-pointer"
        >
          <Smartphone className="w-4 h-4 tac-accent-text shrink-0" />
          ดาวน์โหลด capacitor.config.json
        </button>
      </div>

      {/* Fast PWABuilder option */}
      <div className="rounded-lg bg-[#0B0D0F] border border-white/[0.06] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#ECEEF0]">ทางลัด: แปลงเป็น .APK บน PWABuilder</div>
          <div className="text-[11px] text-[#939CA5] mt-0.5 truncate font-mono">
            {appUrl || 'วางลิงก์ Shared App URL'}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy('url', appUrl, 'ลิงก์แอป')}
            className="min-h-[38px] px-3 rounded-md bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'url' ? (
              <Check className="w-3.5 h-3.5 tac-accent-text" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            คัดลอก URL
          </button>
          <a
            href="https://www.pwabuilder.com"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] px-3 rounded-md bg-[#1B2025] border tac-accent-border text-xs font-medium tac-accent-text hover:bg-white/[0.04] flex items-center gap-1.5"
          >
            เปิด PWABuilder
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Local build command */}
      <div className="rounded-lg bg-[#0B0D0F] border border-white/[0.06] p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#ECEEF0]">คำสั่งบิลด์ .APK บนเครื่อง (Capacitor)</span>
          <button
            type="button"
            onClick={() => void handleCopy('cmd', buildCommand, 'คำสั่งบิลด์')}
            className="min-h-[34px] px-3 rounded-md bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copiedKey === 'cmd' ? (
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
        <div className="font-mono text-[11px] text-[#939CA5] break-words select-all leading-relaxed">
          {buildCommand}
        </div>
      </div>
    </section>
  );
}
