import { useCallback, useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import type { LeafletMouseEvent, Map as LeafletMap } from 'leaflet';
import { Loader2, Search, Camera, Map as MapIcon, Satellite } from 'lucide-react';
import { inputClass } from '../ui/FormControls';
import '../../lib/leafletIcon';

/**
 * Search-and-pin location picker for the admin/builder project form.
 *
 * Built on Leaflet + OpenStreetMap — no API key, no billing account, unlike
 * the Google Maps JS API this replaced (2026-08-11). Tiles come from OSM's
 * public tile server (Esri's free World Imagery service for the Satellite
 * toggle) and address search from Nominatim, OSM's free geocoder; all of
 * these are rate-limit-policed rather than metered, which is why search is
 * debounced and only one request is ever in flight.
 *
 * Picking a search result resolves a typed address to a pin; dragging or
 * clicking the map afterwards only updates the coordinates, not the address
 * text — the two are independently correct (the address is what was
 * searched, the pin is where the building actually sits), so re-geocoding on
 * every nudge would silently overwrite a deliberately fine-tuned choice.
 */

const MAP_HEIGHT = 384;
// Roughly the geographic centre of India — used only until a place is picked.
const INDIA_CENTER: [number, number] = [22.9734, 78.6569];

/**
 * Two free, keyless tile sources. OSM's standard style already renders shop/
 * amenity labels and icons at street zoom — that is the "map" option, not a
 * separate data layer. Satellite is Esri's public World Imagery service (the
 * same tiles a lot of free Leaflet demos use); note its tile URL order is
 * `{z}/{y}/{x}`, not the `{z}/{x}/{y}` every other XYZ source here uses.
 */
const BASE_LAYERS = {
  map: {
    label: 'Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
  },
} as const;

type BaseLayer = keyof typeof BASE_LAYERS;

export interface LocationValue {
  address: string;
  lat: string;
  lng: string;
}

interface SearchResult {
  displayName: string;
  lat: number;
  lng: number;
}

/**
 * Nominatim's usage policy asks for at most one request in flight and no
 * hammering on every keystroke — this debounces input and aborts a
 * still-running lookup the moment a newer one starts, so only the latest
 * keystroke's request ever completes.
 */
function useAddressSearch() {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useCallback((query: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (query.trim().length < 3) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    timerRef.current = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const params = new URLSearchParams({
          format: 'jsonv2',
          q: query,
          countrycodes: 'in',
          limit: '5',
          addressdetails: '0',
        });
        const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
          signal: controller.signal,
        });
        const data: { display_name: string; lat: string; lon: string }[] = await res.json();
        setResults(data.map((d) => ({ displayName: d.display_name, lat: Number(d.lat), lng: Number(d.lon) })));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    abortRef.current?.abort();
  }, []);

  return { results, searching, search, clear: () => setResults([]) };
}

/** Clicking anywhere on the map drops (or moves) the pin there. */
function ClickToPin({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e: LeafletMouseEvent) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function LocationPicker({
  value,
  onChange,
}: {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
}) {
  const [searchText, setSearchText] = useState(value.address);
  const [showResults, setShowResults] = useState(false);
  const [baseLayer, setBaseLayer] = useState<BaseLayer>('map');
  const { results, searching, search, clear } = useAddressSearch();
  const mapRef = useRef<LeafletMap | null>(null);
  // Set right before an onChange this component itself triggered (search
  // pick, drag, click) — the fly-to effect below checks it so a drag doesn't
  // also get force-zoomed back to 16 by its own resulting prop change. Left
  // false, the effect treats the change as external (e.g. a pincode lookup
  // elsewhere in the form) and flies the map there.
  const internalUpdateRef = useRef(false);

  // Only re-synced when a different project's address is loaded in (e.g. the
  // edit modal reused across rows) — not on every keystroke, since typing
  // never writes back to `value.address` until a place is actually selected.
  useEffect(() => setSearchText(value.address), [value.address]);

  const position: [number, number] | null =
    value.lat && value.lng ? [Number(value.lat), Number(value.lng)] : null;

  // Deliberately keyed on the raw lat/lng strings, not the derived `position`
  // tuple (a new array every render) or `mapRef`/`internalUpdateRef` (both
  // stable refs) — those would either re-run every render or never capture
  // the value change this effect exists to react to.
  useEffect(() => {
    if (internalUpdateRef.current) {
      internalUpdateRef.current = false;
      return;
    }
    if (position) mapRef.current?.flyTo(position, Math.max(mapRef.current?.getZoom() ?? 0, 14));
  }, [value.lat, value.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  function flyTo(lat: number, lng: number) {
    mapRef.current?.flyTo([lat, lng], 16);
  }

  function handleResultPick(r: SearchResult) {
    setSearchText(r.displayName);
    setShowResults(false);
    clear();
    internalUpdateRef.current = true;
    onChange({ address: r.displayName, lat: String(r.lat), lng: String(r.lng) });
    flyTo(r.lat, r.lng);
  }

  function handlePin(lat: number, lng: number) {
    internalUpdateRef.current = true;
    onChange({ address: value.address, lat: String(lat), lng: String(lng) });
  }

  const streetViewUrl = position
    ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${position[0]},${position[1]}`
    : null;

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <div className="relative flex-1 min-w-0">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-label pointer-events-none" />
            <input
              className={`${inputClass} pl-9`}
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setShowResults(true);
                search(e.target.value);
              }}
              onFocus={() => setShowResults(true)}
              onBlur={() => setTimeout(() => setShowResults(false), 150)}
              placeholder="Search for the project's address"
            />
            {searching && (
              <Loader2 size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-label animate-spin" />
            )}
          </div>

          {showResults && results.length > 0 && (
            <div className="absolute z-[1000] mt-1 w-full rounded-xl border border-black/[0.08] bg-white shadow-lg overflow-hidden">
              {results.map((r) => (
                <button
                  key={`${r.lat},${r.lng}`}
                  type="button"
                  // onMouseDown fires before the input's onBlur, so the click
                  // is not lost to the blur-driven dropdown close above.
                  onMouseDown={() => handleResultPick(r)}
                  className="w-full text-left px-3.5 py-2.5 text-sm text-dark hover:bg-black/[0.03] border-b border-black/[0.06] last:border-0"
                >
                  {r.displayName}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="inline-flex rounded-xl border border-black/[0.08] bg-white p-1 shrink-0">
          {(Object.keys(BASE_LAYERS) as BaseLayer[]).map((key) => {
            const Icon = key === 'satellite' ? Satellite : MapIcon;
            const active = baseLayer === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setBaseLayer(key)}
                aria-pressed={active}
                title={BASE_LAYERS[key].label}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                  active ? 'bg-dark text-white' : 'text-secondary hover:text-dark'
                }`}
              >
                <Icon size={13} /> {BASE_LAYERS[key].label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl overflow-hidden border border-black/[0.08]">
        <MapContainer
          center={position ?? INDIA_CENTER}
          zoom={position ? 16 : 5}
          style={{ width: '100%', height: MAP_HEIGHT }}
          ref={mapRef}
        >
          <TileLayer key={baseLayer} attribution={BASE_LAYERS[baseLayer].attribution} url={BASE_LAYERS[baseLayer].url} />
          <ClickToPin onPick={handlePin} />
          {position && (
            <Marker
              position={position}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat, lng } = e.target.getLatLng();
                  handlePin(lat, lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-label tabular-nums">
          {position
            ? `${Number(value.lat).toFixed(5)}, ${Number(value.lng).toFixed(5)} — drag the pin, or click the map, to fine-tune`
            : 'Search an address above, or click the map, to drop a pin.'}
        </p>
        {streetViewUrl && (
          <a
            href={streetViewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline shrink-0"
          >
            <Camera size={12} /> Street View
          </a>
        )}
      </div>
    </div>
  );
}
