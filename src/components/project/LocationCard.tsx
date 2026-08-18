import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import { ExternalLink } from 'lucide-react';
import '../../lib/leafletIcon';

/**
 * Map + address table for the "stone" page's Location section.
 *
 * The map itself (Leaflet + OpenStreetMap tiles, no API key — see the prior
 * version of this file's note on why that stack is load-bearing: this card
 * renders on every anonymous visit) is unchanged. What changed is the layout
 * (map left, table right, matching the mockup) and the table's fields, which
 * now include `state`/`pincode`/`landmark` — added to `ApiProject` this
 * session — alongside the locality/city this card already showed.
 *
 * `coordinates` arrives GeoJSON-ordered (`[lng, lat]`); every maps URL and
 * Leaflet itself want `lat,lng` — the swap below is that, not a typo.
 */

const HINT_DURATION_MS = 1200;

/**
 * Leaflet's `scrollWheelZoom` option is a plain on/off switch — it has no
 * "only with a modifier key" mode. This toggles it live based on the wheel
 * event's `ctrlKey`/`metaKey`, so a plain scroll pans the page (the map
 * never traps it) and Ctrl/Cmd+scroll zooms the map, matching the gesture
 * users already know from Google Maps embeds.
 */
function CtrlScrollZoom() {
  const map = useMap();
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    map.scrollWheelZoom.disable();
    const container = map.getContainer();
    let hintTimer: ReturnType<typeof setTimeout> | undefined;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        if (!map.scrollWheelZoom.enabled()) map.scrollWheelZoom.enable();
        return;
      }
      if (map.scrollWheelZoom.enabled()) map.scrollWheelZoom.disable();
      setShowHint(true);
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => setShowHint(false), HINT_DURATION_MS);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
      clearTimeout(hintTimer);
    };
  }, [map]);

  if (!showHint) return null;
  return (
    <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-black/40 pointer-events-none">
      <span className="text-white text-sm font-medium bg-black/60 px-3 py-1.5 rounded">
        Use Ctrl + scroll to zoom
      </span>
    </div>
  );
}
export function LocationCard({
  locality,
  city,
  state,
  pincode,
  landmark,
  coordinates,
}: {
  locality: string;
  city: string;
  state: string | null;
  pincode: string | null;
  landmark: string | null;
  coordinates: [number, number] | null;
}) {
  const mapsUrl = coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${coordinates[1]},${coordinates[0]}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${locality} ${city} ${state ?? ''}`.trim())}`;

  const position: [number, number] | null = coordinates ? [coordinates[1], coordinates[0]] : null;

  const rows: { label: string; value: string; mono?: boolean; align?: 'right' }[] = [
    { label: 'Locality', value: locality },
    { label: 'City', value: city },
    ...(state ? [{ label: 'State', value: state }] : []),
    ...(pincode ? [{ label: 'Pincode', value: pincode, mono: true }] : []),
    ...(landmark ? [{ label: 'Landmark', value: landmark, align: 'right' as const }] : []),
  ];

  return (
    <div className="border border-stone-border bg-stone-card grid grid-cols-1 md:grid-cols-[1fr_380px]">
      <div className="h-[320px] relative overflow-hidden">
        {position ? (
          <MapContainer
            center={position}
            zoom={15}
            scrollWheelZoom={false}
            attributionControl={false}
            style={{ width: '100%', height: '100%' }}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={position} />
            <CtrlScrollZoom />
          </MapContainer>
        ) : (
          <div
            className="w-full h-full flex items-center justify-center font-mono text-xs text-[#9A948B]"
            style={{ backgroundImage: 'repeating-linear-gradient(135deg, #E7E3DC 0 10px, #F1EEE8 10px 20px)' }}
          >
            Map unavailable
          </div>
        )}
      </div>
      <div className="border-l border-stone-hairline-soft p-7 flex flex-col">
        <div className="flex flex-col">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex justify-between gap-5 py-3 border-t border-stone-hairline-soft text-[15px] text-stone-ink last:border-b"
            >
              <span className="text-stone-muted shrink-0">{row.label}</span>
              <span className={`${row.mono ? 'font-mono text-sm' : ''} ${row.align === 'right' ? 'text-right' : ''}`}>
                {row.value}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-auto pt-5">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-blue hover:underline"
          >
            Open in Maps <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </div>
  );
}
