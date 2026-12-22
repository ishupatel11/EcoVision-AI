'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Layers, Maximize2, Crosshair, Navigation, Truck, Star, ShieldCheck, IndianRupee } from 'lucide-react'
import type { RecyclingCenter } from '@/types'

export type MapCameraTrigger = {
  mode: 'fit_all' | 'focus_selected' | 'focus_user'
  seq: number
}

type TileStyleId = 'dark' | 'street' | 'satellite'

const TILE_LAYERS: Record<
  TileStyleId,
  { label: string; url: string; attribution: string }
> = {
  dark: {
    label: 'Dark',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  street: {
    label: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri',
  },
}

const CATEGORY_THEME: Record<string, { color: string; glow: string; label: string; short: string }> = {
  e_waste: { color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.45)', label: 'E-Waste', short: '⚡' },
  battery: { color: '#ef4444', glow: 'rgba(239, 68, 68, 0.45)', label: 'Battery', short: '🔋' },
  plastic_bottle: { color: '#06b6d4', glow: 'rgba(6, 182, 212, 0.45)', label: 'Plastics', short: '♻' },
  metal: { color: '#6366f1', glow: 'rgba(99, 102, 241, 0.45)', label: 'Metals', short: '⚙' },
  paper: { color: '#14b8a6', glow: 'rgba(20, 184, 166, 0.45)', label: 'Paper', short: '📦' },
  organic_waste: { color: '#22c55e', glow: 'rgba(34, 197, 94, 0.45)', label: 'Organic', short: '🌿' },
  clothes: { color: '#a855f7', glow: 'rgba(168, 85, 247, 0.45)', label: 'Textiles', short: '👕' },
  glass: { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)', label: 'Glass', short: '🥃' },
}

function getCenterTheme(center: RecyclingCenter) {
  const cats = (center.accepted_categories || []).map((c) => c.toLowerCase())
  for (const key of ['e_waste', 'battery', 'plastic_bottle', 'metal', 'paper', 'organic_waste', 'clothes', 'glass']) {
    if (cats.includes(key)) {
      return CATEGORY_THEME[key]
    }
  }
  return { color: '#10b981', glow: 'rgba(16, 185, 129, 0.45)', label: 'Hub', short: '♻' }
}

function createUserIcon() {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
        <div class="eco-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(34,197,94,0.45);"></div>
        <div style="position:relative;width:14px;height:14px;background:#22c55e;border:3px solid #ffffff;border-radius:9999px;box-shadow:0 0 14px rgba(34,197,94,0.9);"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })
}

function createFacilityIcon(
  color: string,
  glow: string,
  symbol: string,
  isSelected: boolean,
  isFavorite: boolean,
  isDepot: boolean
) {
  const size = isSelected ? 34 : 24
  const anchor = size / 2
  const ringHtml = isSelected
    ? `<div class="eco-pulse-ring" style="position:absolute;inset:-5px;border-radius:9999px;border:2px solid ${color};background:${glow};"></div>`
    : ''
  const favHtml = isFavorite
    ? `<div style="position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:9999px;background:#fbbf24;border:1.5px solid #0f172a;display:flex;align-items:center;justify-content:center;font-size:8px;color:#0f172a;font-weight:900;">★</div>`
    : ''
  const borderStyle = isSelected
    ? '3px solid #ffffff'
    : isDepot
    ? '2px dashed rgba(255,255,255,0.9)'
    : '2px solid rgba(255,255,255,0.85)'

  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
        ${ringHtml}
        <div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${borderStyle};box-shadow:0 4px 14px ${glow}, 0 2px 6px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-size:${isSelected ? 14 : 11}px;line-height:1;color:#ffffff;transition:transform 0.2s ease;">
          <span>${symbol}</span>
        </div>
        ${favHtml}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [anchor, anchor],
    popupAnchor: [0, -anchor],
  })
}

function MapViewController({
  userLat,
  userLng,
  centers,
  selectedCenter,
  viewTrigger,
}: {
  userLat: number
  userLng: number
  centers: RecyclingCenter[]
  selectedCenter: RecyclingCenter | null
  viewTrigger?: MapCameraTrigger
}) {
  const map = useMap()
  const didInitRef = useRef(false)

  // Fit bounds once centers arrive for the first time
  useEffect(() => {
    if (didInitRef.current) return
    if (centers.length > 0) {
      didInitRef.current = true
      const points: [number, number][] = centers.map((c) => [c.latitude, c.longitude])
      if (points.length === 1) {
        map.setView(points[0], 12, { animate: true })
      } else {
        const bounds = L.latLngBounds(points)
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 11, animate: true })
      }
    }
  }, [centers, map])

  // Respond to explicit camera triggers (selecting a card, clicking Fit All, or Locate Me)
  useEffect(() => {
    if (!viewTrigger || viewTrigger.seq === 0) return

    if (viewTrigger.mode === 'focus_selected' && selectedCenter) {
      map.flyTo([selectedCenter.latitude, selectedCenter.longitude], 13, {
        duration: 0.85,
        easeLinearity: 0.25,
      })
      return
    }

    if (viewTrigger.mode === 'focus_user') {
      map.flyTo([userLat, userLng], 11, {
        duration: 0.85,
        easeLinearity: 0.25,
      })
      return
    }

    if (viewTrigger.mode === 'fit_all') {
      if (centers.length > 0) {
        const bounds = L.latLngBounds(centers.map((c) => [c.latitude, c.longitude] as [number, number]))
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12, animate: true })
      } else {
        map.flyTo([userLat, userLng], 6, { duration: 0.85 })
      }
    }
  }, [viewTrigger, selectedCenter, userLat, userLng, centers, map])

  return null
}

interface Props {
  userLat: number
  userLng: number
  locationLabel?: string
  radiusKm?: number | null
  centers: RecyclingCenter[]
  selectedCenter: RecyclingCenter | null
  onSelectCenter: (c: RecyclingCenter) => void
  onRequestPickup?: (c: RecyclingCenter) => void
  viewTrigger?: MapCameraTrigger
  onFitAll?: () => void
  onFocusUser?: () => void
  favoriteIds?: Set<string>
}

export default function RecyclingMap({
  userLat,
  userLng,
  locationLabel = 'Your Location',
  radiusKm = null,
  centers,
  selectedCenter,
  onSelectCenter,
  onRequestPickup,
  viewTrigger,
  onFitAll,
  onFocusUser,
  favoriteIds,
}: Props) {
  const [tileStyle, setTileStyle] = useState<TileStyleId>('dark')
  const userIcon = useMemo(() => createUserIcon(), [])
  const activeTile = TILE_LAYERS[tileStyle]

  return (
    <div
      className={`ecovision-map relative w-full h-full rounded-[22px] overflow-hidden bg-slate-950 ${
        tileStyle === 'dark' ? 'ecovision-map-dark' : ''
      }`}
    >
      <MapContainer
        center={[userLat, userLng]}
        zoom={5}
        style={{ width: '100%', height: '100%', background: '#0b1220' }}
        zoomControl={true}
      >
        <TileLayer
          key={tileStyle === 'satellite' ? 'satellite' : 'osm'}
          url={activeTile.url}
          attribution={activeTile.attribution}
        />

        <MapViewController
          userLat={userLat}
          userLng={userLng}
          centers={centers}
          selectedCenter={selectedCenter}
          viewTrigger={viewTrigger}
        />

        {/* Radius Ring when radius filter is active */}
        {radiusKm && radiusKm > 0 && (
          <Circle
            center={[userLat, userLng]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: '#22c55e',
              fillColor: '#22c55e',
              fillOpacity: 0.06,
              weight: 1.5,
              dashArray: '6 6',
            }}
          />
        )}

        {/* Dashed vector line between user location & selected facility */}
        {selectedCenter && (
          <Polyline
            positions={[
              [userLat, userLng],
              [selectedCenter.latitude, selectedCenter.longitude],
            ]}
            pathOptions={{
              color: '#34d399',
              weight: 2.5,
              opacity: 0.85,
              dashArray: '8 8',
            }}
          />
        )}

        {/* User location marker */}
        <Marker position={[userLat, userLng]} icon={userIcon} zIndexOffset={900}>
          <Tooltip direction="top" offset={[0, -10]} className="ecovision-tooltip">
            📍 {locationLabel}
          </Tooltip>
          <Popup>
            <div className="p-1 min-w-[180px]">
              <p className="text-xs font-bold text-emerald-400">📍 Active Origin</p>
              <p className="text-[11px] text-slate-200 mt-0.5">{locationLabel}</p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">
                {userLat.toFixed(4)}, {userLng.toFixed(4)}
              </p>
            </div>
          </Popup>
        </Marker>

        {/* Recycling Centers & Companies */}
        {centers.map((c) => {
          const isSelected = selectedCenter?.id === c.id
          const isFav = favoriteIds?.has(c.id) ?? false
          const isDepot = c.facility_kind === 'depot'
          const theme = getCenterTheme(c)
          const markerIcon = createFacilityIcon(
            theme.color,
            theme.glow,
            theme.short,
            isSelected,
            isFav,
            isDepot
          )

          return (
            <Marker
              key={c.id}
              position={[c.latitude, c.longitude]}
              icon={markerIcon}
              zIndexOffset={isSelected ? 1000 : isFav ? 500 : 100}
              eventHandlers={{ click: () => onSelectCenter(c) }}
            >
              <Tooltip direction="top" offset={[0, -12]} className="ecovision-tooltip">
                <span>{c.name}</span>
                {c.distance_km !== null && c.distance_km !== undefined ? (
                  <span className="ml-1.5 text-emerald-400">· {c.distance_km} km</span>
                ) : null}
              </Tooltip>

              <Popup maxWidth={290}>
                <div className="p-1.5 space-y-2.5 min-w-[235px]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                          style={{
                            background: `${theme.color}22`,
                            color: theme.color,
                            border: `1px solid ${theme.color}55`,
                          }}
                        >
                          {isDepot ? 'Drop-off Hub' : 'Verified Buyer'}
                        </span>
                        {c.is_verified && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-400 font-semibold">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1 leading-snug">{c.name}</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">{c.address}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] border-y border-white/10 py-1.5">
                    <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                      <Star className="w-3 h-3 fill-amber-400" /> {c.rating || 4.8}
                    </span>
                    {c.distance_km !== null && c.distance_km !== undefined && (
                      <span className="text-cyan-300 font-mono font-semibold">
                        {c.distance_km} km away
                      </span>
                    )}
                    {c.top_price_per_ton ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-400 font-bold">
                        <IndianRupee className="w-3 h-3" />
                        {Math.round(c.top_price_per_ton / 1000)}k/t
                      </span>
                    ) : null}
                  </div>

                  {c.acceptedTypes && c.acceptedTypes.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {c.acceptedTypes.slice(0, 4).map((t, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-slate-200 border border-white/10"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${c.latitude},${c.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 !text-white text-[11px] font-semibold transition-colors"
                    >
                      <Navigation className="w-3 h-3 text-cyan-400" /> Directions
                    </a>
                    {onRequestPickup && c.facility_kind === 'company' && (
                      <button
                        type="button"
                        onClick={() => onRequestPickup(c)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition-colors"
                      >
                        <Truck className="w-3 h-3" /> Book Pickup
                      </button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>

      {/* Top-Right Floating Map Controls: Layer Style + Camera Actions */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col items-end gap-2">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-white/15 shadow-xl">
          <Layers className="w-3.5 h-3.5 text-emerald-400 ml-2 mr-1" />
          {(Object.keys(TILE_LAYERS) as TileStyleId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTileStyle(id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all ${
                tileStyle === id
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {TILE_LAYERS[id].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {onFocusUser && (
            <button
              type="button"
              onClick={onFocusUser}
              title="Center on my location"
              className="px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-slate-200 hover:text-emerald-400 flex items-center gap-1.5 shadow-xl transition-all"
            >
              <Crosshair className="w-3.5 h-3.5 text-emerald-400" /> My Area
            </button>
          )}
          {onFitAll && (
            <button
              type="button"
              onClick={onFitAll}
              title="Fit all matching facilities"
              className="px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-slate-200 hover:text-cyan-400 flex items-center gap-1.5 shadow-xl transition-all"
            >
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" /> Fit All
            </button>
          )}
        </div>
      </div>

      {/* Bottom-Left Compact Color Legend */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-[400] flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-white/15 text-[10px] font-medium text-slate-200 shadow-xl">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white inline-block" /> You
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> E-Waste
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" /> Plastics
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> Metals
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-500 inline-block" /> Paper
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> Organic
        </span>
      </div>
    </div>
  )
}
