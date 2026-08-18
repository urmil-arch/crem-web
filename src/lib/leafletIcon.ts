import L from 'leaflet';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

/**
 * Leaflet's default marker icon is wired to a relative `images/` path meant
 * for a plain `<script>` include — under Vite's bundler that path 404s and
 * every marker renders invisible. `_getIconUrl` is the private method that
 * does the broken lookup; deleting it (an intentional cast past its private
 * typing, not a stray `any`) falls back to `mergeOptions` below instead.
 */
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl });
