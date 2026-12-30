import {
  Compass,
  ExternalLink,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Trash2,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {GpsSnapshot, OfflineWaypoint} from '../types/launcher';

// Simplified Thailand border outline coordinates [lng, lat] for crisp offline vector map
const THAILAND_OUTLINE: Array<[number, number]> = [
  [99.88, 20.46], [100.38, 20.28], [100.46, 19.65], [101.28, 19.48], [101.18, 18.65],
  [101.08, 17.56], [102.08, 17.85], [103.32, 18.28], [104.78, 17.42], [105.58, 15.64],
  [105.08, 14.34], [103.22, 14.32], [102.58, 13.72], [102.92, 11.68], [101.78, 12.64],
  [100.88, 12.78], [100.62, 13.52], [100.08, 13.45], [99.82, 12.38], [99.42, 10.92],
  [99.22, 9.25], [100.08, 8.95], [100.62, 7.12], [101.92, 6.24], [101.12, 5.72],
  [100.12, 6.52], [99.42, 7.38], [98.35, 7.82], [98.32, 9.18], [98.58, 10.22],
  [99.18, 11.88], [99.12, 13.25], [98.28, 14.52], [98.52, 16.58], [97.48, 18.08],
  [97.92, 19.45], [99.02, 19.95],
];

const BOUNDS = {
  minLng: 96.5,
  maxLng: 106.5,
  minLat: 5.2,
  maxLat: 21.0,
};

function project(lat: number, lng: number, w = 520, h = 680) {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * w;
  const y = ((BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * h;
  return {x, y};
}

interface OfflineMapViewProps {
  waypoints: OfflineWaypoint[];
  gps: GpsSnapshot;
  onAddWaypoint: (wp: OfflineWaypoint) => void;
  onRemoveWaypoint: (id: string) => void;
  onRequestGps: () => void;
}

export function OfflineMapView({
  waypoints,
  gps,
  onAddWaypoint,
  onRemoveWaypoint,
  onRequestGps,
}: OfflineMapViewProps) {
  const [selectedId, setSelectedId] = useState<string>(waypoints[0]?.id ?? '');
  const [zoom, setZoom] = useState<number>(1);
  const [newName, setNewName] = useState('');
  const [newLat, setNewLat] = useState('');
  const [newLng, setNewLng] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const selected = useMemo(
    () => waypoints.find((w) => w.id === selectedId) ?? waypoints[0] ?? null,
    [waypoints, selectedId],
  );

  const outlinePath = useMemo(() => {
    return (
      THAILAND_OUTLINE.map(([lng, lat], i) => {
        const {x, y} = project(lat, lng);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const gpsPoint = useMemo(() => {
    if (gps.status !== 'active' || gps.lat === null || gps.lng === null) return null;
    if (
      gps.lat < BOUNDS.minLat ||
      gps.lat > BOUNDS.maxLat ||
      gps.lng < BOUNDS.minLng ||
      gps.lng > BOUNDS.maxLng
    ) {
      return null;
    }
    return project(gps.lat, gps.lng);
  }, [gps]);

  const handleSaveWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(newLat || gps.lat);
    const lng = Number(newLng || gps.lng);
    if (!newName.trim() || Number.isNaN(lat) || Number.isNaN(lng)) return;
    const wp: OfflineWaypoint = {
      id: `wp-${Date.now()}`,
      name: newName.trim(),
      region: 'พิกัดบันทึกเอง',
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
      category: 'saved',
      note: 'บันทึกไว้ในเครื่อง ใช้งานออฟไลน์ได้',
    };
    onAddWaypoint(wp);
    setSelectedId(wp.id);
    setNewName('');
    setNewLat('');
    setNewLng('');
    setShowAddForm(false);
  };

  const openGoogleMaps = (wp: OfflineWaypoint) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${wp.lat},${wp.lng}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openGeoIntent = (wp: OfflineWaypoint) => {
    window.location.href = `geo:${wp.lat},${wp.lng}?q=${wp.lat},${wp.lng}(${encodeURIComponent(wp.name)})`;
  };

  return (
    <div className="h-full max-w-[1440px] mx-auto px-4 py-4 lg:px-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto lg:overflow-hidden">
      {/* LEFT: Tactical Offline Vector Map Canvas */}
      <div className="lg:col-span-7 relative min-h-[380px] lg:min-h-0 rounded-xl bg-[#0F1316] border border-white/[0.08] overflow-hidden flex flex-col">
        {/* Map Overlay Controls */}
        <div className="absolute top-4 left-4 z-20 flex flex-col gap-1">
          <div className="text-xs font-medium text-[#ECEEF0]">แผนที่พิกัดออฟไลน์ · ประเทศไทย</div>
          <div className="text-[11px] font-mono text-[#939CA5] tabular-nums">
            {gps.status === 'active' && gps.lat !== null && gps.lng !== null
              ? `GPS ${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)}`
              : 'สแตนด์บาย GPS · ข้อมูลจุดหมายพร้อมออฟไลน์'}
          </div>
        </div>

        <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
            aria-label="ซูมเข้า"
            className="min-h-[44px] min-w-[44px] rounded-lg bg-[#14181B]/95 border border-white/10 flex items-center justify-center text-[#ECEEF0] hover:border-white/25 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
            aria-label="ซูมออก"
            className="min-h-[44px] min-w-[44px] rounded-lg bg-[#14181B]/95 border border-white/10 flex items-center justify-center text-[#ECEEF0] hover:border-white/25 cursor-pointer"
          >
            <Minus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onRequestGps}
            aria-label="จับสัญญาณ GPS"
            className="min-h-[44px] min-w-[44px] rounded-lg bg-[#14181B]/95 border border-white/10 flex items-center justify-center tac-accent-text hover:border-white/25 cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Vector SVG Canvas */}
        <div className="flex-1 flex items-center justify-center overflow-hidden p-4">
          <svg
            viewBox="0 0 520 680"
            className="w-full h-full max-h-[600px] transition-transform duration-200"
            style={{transform: `scale(${zoom})`}}
          >
            <defs>
              <pattern id="tac-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="520" height="680" fill="url(#tac-grid)" />

            {/* Thailand vector silhouette */}
            <path
              d={outlinePath}
              fill="rgba(27, 32, 37, 0.85)"
              stroke="rgba(255, 255, 255, 0.2)"
              strokeWidth="1.5"
            />

            {/* Connecting route hairline from Bangkok hub to selected */}
            {selected && waypoints[0] && selected.id !== waypoints[0].id && (
              <line
                x1={project(waypoints[0].lat, waypoints[0].lng).x}
                y1={project(waypoints[0].lat, waypoints[0].lng).y}
                x2={project(selected.lat, selected.lng).x}
                y2={project(selected.lat, selected.lng).y}
                stroke="var(--tac-accent)"
                strokeWidth="1.5"
                strokeDasharray="6 5"
                opacity="0.7"
              />
            )}

            {/* Offline Waypoints */}
            {waypoints.map((wp) => {
              const p = project(wp.lat, wp.lng);
              const active = selected?.id === wp.id;
              return (
                <g
                  key={wp.id}
                  onClick={() => setSelectedId(wp.id)}
                  className="cursor-pointer"
                >
                  {active && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="14"
                      fill="none"
                      stroke="var(--tac-accent)"
                      strokeWidth="1.5"
                      opacity="0.7"
                    />
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={active ? 6 : 4.5}
                    fill={active ? 'var(--tac-accent)' : '#ECEEF0'}
                    stroke="#0B0D0F"
                    strokeWidth="2"
                  />
                  <text
                    x={p.x + 11}
                    y={p.y + 4}
                    fill={active ? '#ECEEF0' : '#939CA5'}
                    fontSize={active ? '13' : '11'}
                    fontWeight={active ? '600' : '400'}
                    fontFamily="IBM Plex Sans Thai, sans-serif"
                  >
                    {wp.name.split(' ')[0]}
                  </text>
                </g>
              );
            })}

            {/* Live GPS Location Marker */}
            {gpsPoint && (
              <g>
                <circle
                  cx={gpsPoint.x}
                  cy={gpsPoint.y}
                  r="10"
                  fill="rgba(56, 189, 248, 0.25)"
                  stroke="#38BDF8"
                  strokeWidth="1.5"
                />
                <circle cx={gpsPoint.x} cy={gpsPoint.y} r="4" fill="#38BDF8" />
              </g>
            )}
          </svg>
        </div>

        {/* Bottom Compass Readout */}
        <div className="px-4 py-3 border-t border-white/[0.06] bg-[#14181B]/90 flex items-center justify-between text-xs text-[#939CA5]">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <Compass className="w-4 h-4 tac-accent-text" />
            <span>{gps.heading !== null ? `${gps.heading}°` : 'N 0°'}</span>
            <span aria-hidden="true">·</span>
            <span>{waypoints.length} พิกัดในเครื่อง</span>
          </div>
          <span>พร้อมใช้งานแบบไม่ต้องต่อเน็ต</span>
        </div>
      </div>

      {/* RIGHT: Selected Destination + Saved Waypoints List + Offline Guide */}
      <div className="lg:col-span-5 flex flex-col gap-4 min-h-0 overflow-y-auto pr-0.5">
        {selected && (
          <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#939CA5]">{selected.region}</div>
                <h3 className="mt-1 text-xl font-semibold text-[#ECEEF0]">{selected.name}</h3>
                <div className="mt-1 font-mono text-xs text-[#66707A] tabular-nums">
                  {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
                </div>
                {selected.note && <p className="mt-2 text-xs text-[#939CA5]">{selected.note}</p>}
              </div>
              <MapPin className="w-5 h-5 tac-accent-text shrink-0 mt-1" />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openGeoIntent(selected)}
                className="min-h-[48px] px-3 rounded-lg tac-accent-bg text-[#0B0D0F] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Navigation className="w-4 h-4" />
                นำทางในแอปแผนที่
              </button>
              <button
                type="button"
                onClick={() => openGoogleMaps(selected)}
                className="min-h-[48px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-[#ECEEF0] text-sm font-medium flex items-center justify-center gap-2 hover:border-white/25 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                Google Maps
              </button>
            </div>
          </div>
        )}

        {/* Saved Waypoints List */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-5 flex-1 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#ECEEF0]">จุดหมายที่บันทึกออฟไลน์</h3>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="min-h-[36px] px-3 rounded-lg bg-[#1B2025] border border-white/10 text-xs font-medium text-[#ECEEF0] hover:border-white/25 cursor-pointer"
            >
              {showAddForm ? 'ยกเลิก' : 'เพิ่มพิกัด'}
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleSaveWaypoint} className="space-y-2.5 pb-3 border-b border-white/[0.08]">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="ชื่อสถานที่ เช่น บ้าน, ปั๊มประจำ"
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="any"
                  value={newLat}
                  onChange={(e) => setNewLat(e.target.value)}
                  placeholder={gps.lat ? `${gps.lat.toFixed(4)}` : 'ละติจูด (เช่น 13.75)'}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm font-mono text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
                  required={gps.lat === null}
                />
                <input
                  type="number"
                  step="any"
                  value={newLng}
                  onChange={(e) => setNewLng(e.target.value)}
                  placeholder={gps.lng ? `${gps.lng.toFixed(4)}` : 'ลองจิจูด (เช่น 100.50)'}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#0B0D0F] border border-white/12 text-sm font-mono text-[#ECEEF0] placeholder:text-[#66707A] focus:outline-none focus:border-[#E59A24]"
                  required={gps.lng === null}
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-lg tac-accent-bg text-[#0B0D0F] text-sm font-semibold cursor-pointer"
              >
                บันทึกพิกัดออฟไลน์
              </button>
            </form>
          )}

          <div className="divide-y divide-white/[0.06] overflow-y-auto max-h-[260px]">
            {waypoints.map((wp) => {
              const active = selected?.id === wp.id;
              return (
                <div
                  key={wp.id}
                  className={`flex items-center justify-between py-2.5 px-2 rounded-lg transition-colors ${
                    active ? 'bg-white/[0.04]' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(wp.id)}
                    className="flex-1 text-left cursor-pointer min-h-[40px]"
                  >
                    <div className={`text-sm font-medium ${active ? 'tac-accent-text' : 'text-[#ECEEF0]'}`}>
                      {wp.name}
                    </div>
                    <div className="text-xs text-[#66707A] font-mono tabular-nums">
                      {wp.region} · {wp.lat.toFixed(2)}, {wp.lng.toFixed(2)}
                    </div>
                  </button>
                  {wp.category === 'saved' && (
                    <button
                      type="button"
                      onClick={() => onRemoveWaypoint(wp.id)}
                      aria-label={`ลบ ${wp.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#66707A] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Concise Offline Map Preparation Note */}
        <div className="bg-[#14181B] border border-white/[0.08] rounded-xl p-4 text-xs text-[#939CA5] leading-relaxed">
          <div className="font-medium text-[#ECEEF0] mb-1">ตั้งค่า Google Maps ออฟไลน์บนจอแอนดรอย</div>
          เปิดแอป Google Maps → แตะรูปโปรไฟล์ → แผนที่ออฟไลน์ (Offline maps) → เลือกพื้นที่ประเทศไทยที่ขับประจำ แล้วดาวน์โหลดเก็บไว้ในเครื่อง เพื่อให้ใช้นำทางได้แม้ไม่มีสัญญาณมือถือ
        </div>
      </div>
    </div>
  );
}
