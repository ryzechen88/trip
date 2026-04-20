import { ProviderBoundaries, Place } from '../types/poi';
import { TripItem } from '../types/trip';

declare global {
  interface Window {
    __tripGoogleMapsApiKey?: string | null;
    __tripGoogleMapsPromise?: Promise<void>;
    __tripGoogleMapsInit?: () => void;
  }
}

export const DEFAULT_TILE_URL = 'google';

export interface ContextMenuItem {
  text: string;
  index?: number;
  icon?: string;
  callback?: any;
}

export type LatLngTuple = [number, number];
export type LatLngLiteral = { lat: number; lng: number };
export type MapInstance = any;
export type MarkerInstance = any;
export type LayerGroupInstance = any;
export type BoundsInstance = any;
export type MapMouseEvent = { latlng: { lat: number; lng: number } };

function toLiteral(input: LatLngTuple | LatLngLiteral): LatLngLiteral {
  return Array.isArray(input) ? { lat: input[0], lng: input[1] } : input;
}

function withEquals(position: LatLngLiteral) {
  return {
    lat: position.lat,
    lng: position.lng,
    equals: (other: LatLngTuple | LatLngLiteral) => {
      const target = toLiteral(other);
      return target.lat === position.lat && target.lng === position.lng;
    },
  };
}

export function setGoogleMapsApiKey(apiKey?: string | null) {
  window.__tripGoogleMapsApiKey = apiKey || null;
}

export function isGoogleMapsReady() {
  return !!(window.__tripGoogleMapsApiKey && (window as any).google?.maps?.Map && (window as any).google?.maps?.Marker);
}

export async function loadGoogleMapsApi(apiKey?: string | null) {
  if (apiKey !== undefined) setGoogleMapsApiKey(apiKey);
  if (!window.__tripGoogleMapsApiKey) throw new Error('Google Maps API key missing');
  if ((window as any).google?.maps?.Map) return;
  if (window.__tripGoogleMapsPromise) {
    await window.__tripGoogleMapsPromise;
    return;
  }

  window.__tripGoogleMapsPromise = new Promise<void>((resolve, reject) => {
    const finish = () => {
      if ((window as any).google?.maps?.Map) resolve();
      else reject(new Error('Google Maps API was loaded but is not ready'));
    };

    window.__tripGoogleMapsInit = () => {
      finish();
      delete window.__tripGoogleMapsInit;
    };

    const existing = document.querySelector<HTMLScriptElement>('script[data-trip-google-maps]');
    if (existing) {
      if ((window as any).google?.maps?.Map) {
        finish();
        return;
      }
      existing.addEventListener('load', () => finish(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.dataset['tripGoogleMaps'] = 'true';
    script.async = true;
    script.defer = true;
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(window.__tripGoogleMapsApiKey!)}` +
      `&v=weekly&libraries=places&callback=__tripGoogleMapsInit`;
    script.onerror = () => reject(new Error('Google Maps script failed to load'));
    document.head.appendChild(script);
  }).catch((error) => {
    document.querySelector('script[data-trip-google-maps]')?.remove();
    window.__tripGoogleMapsPromise = undefined;
    delete window.__tripGoogleMapsInit;
    throw error;
  });

  await window.__tripGoogleMapsPromise;
}

class GoogleLayerGroup {
  protected map: GoogleMapAdapter | null = null;
  protected layers: any[] = [];

  addLayer(layer: any) {
    this.layers.push(layer);
    if (this.map?.googleMap) layer.addTo?.(this.map);
    return this;
  }

  addLayers(layers: any[]) {
    layers.forEach((layer) => this.addLayer(layer));
    return this;
  }

  clearLayers() {
    this.layers.forEach((layer) => layer.remove?.());
    this.layers = [];
    return this;
  }

  removeLayers(targets: any[]) {
    const removeSet = new Set(targets);
    this.layers = this.layers.filter((layer) => {
      if (!removeSet.has(layer)) return true;
      layer.remove?.();
      return false;
    });
    return this;
  }

  getLayers() {
    return [...this.layers];
  }

  eachLayer(callback: (layer: any) => void) {
    this.layers.forEach(callback);
  }

  addTo(map: GoogleMapAdapter) {
    this.map = map;
    this.layers.forEach((layer) => layer.addTo?.(map));
    return this;
  }

  remove() {
    this.clearLayers();
    this.map = null;
  }
}

class GoogleFeatureGroup extends GoogleLayerGroup {}

class GoogleMarker {
  options: Record<string, any>;
  marker: any;
  content: HTMLElement;
  map: GoogleMapAdapter | null = null;
  private listeners = new Map<string, Array<(event?: any) => void>>();

  constructor(position: LatLngLiteral, content: HTMLElement, options: Record<string, any> = {}) {
    this.options = { ...options };
    this.content = content;
    const g = (window as any).google;
    const iconSize = options['iconSize'] ?? 56;
    const anchor = Math.round(iconSize / 2);
    const icon =
      options['icon'] ??
      {
        url:
          'data:image/svg+xml;charset=UTF-8,' +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><foreignObject width="64" height="64">${new XMLSerializer().serializeToString(content)}</foreignObject></svg>`,
          ),
        scaledSize: new g.maps.Size(iconSize, iconSize),
        anchor: new g.maps.Point(anchor, anchor),
      };
    this.marker = new g.maps.Marker({
      position,
      title: options['title'],
      zIndex: options['zIndexOffset'] ?? 0,
      icon,
      optimized: options['optimized'],
    });

    this.marker.addListener('click', (event: any) => this.emit('click', this.decorateEvent(event)));
    this.marker.addListener('rightclick', (event: any) => this.emit('contextmenu', this.decorateEvent(event)));
    this.marker.addListener('mouseover', () => this.emit('mouseover'));
    this.marker.addListener('mouseout', () => this.emit('mouseout'));
  }

  private decorateEvent(event: any) {
    return { ...event, target: this, latlng: this.getLatLng() };
  }

  private emit(eventName: string, payload?: any) {
    (this.listeners.get(eventName) || []).forEach((listener) => listener(payload));
  }

  on(eventName: string, callback: (event?: any) => void) {
    eventName
      .split(/\s+/)
      .filter(Boolean)
      .forEach((name) => {
        const callbacks = this.listeners.get(name) || [];
        callbacks.push(callback);
        this.listeners.set(name, callbacks);
      });
    return this;
  }

  addTo(map: GoogleMapAdapter) {
    this.map = map;
    if (typeof this.marker.setMap === 'function') this.marker.setMap(map.googleMap);
    else this.marker.map = map.googleMap;
    this.emit('add', { target: this });
    return this;
  }

  remove() {
    if (typeof this.marker.setMap === 'function') this.marker.setMap(null);
    else this.marker.map = null;
    this.map = null;
  }

  getElement() {
    return this.content;
  }

  getLatLng() {
    const pos = this.marker.position;
    return withEquals({
      lat: typeof pos.lat === 'function' ? pos.lat() : pos.lat,
      lng: typeof pos.lng === 'function' ? pos.lng() : pos.lng,
    });
  }

  closeTooltip() {}

  setZIndexOffset(offset: number) {
    this.marker.zIndex = offset;
  }
}

class GooglePolyline {
  private map: GoogleMapAdapter | null = null;
  private listeners = new Map<string, Array<() => void>>();
  polyline: any;
  private latlngs: LatLngLiteral[];

  constructor(latlngs: LatLngLiteral[], options: Record<string, any>) {
    this.latlngs = latlngs;
    const g = (window as any).google;
    this.polyline = new g.maps.Polyline({
      path: latlngs,
      strokeColor: options['color'] ?? '#2563eb',
      strokeWeight: options['weight'] ?? 4,
      strokeOpacity: options['opacity'] ?? 0.7,
      clickable: true,
    });
    this.polyline.addListener('click', () => this.emit('click'));
    this.polyline.addListener('mouseover', () => this.emit('mouseover'));
    this.polyline.addListener('mouseout', () => this.emit('mouseout'));
  }

  private emit(eventName: string) {
    (this.listeners.get(eventName) || []).forEach((listener) => listener());
  }

  on(eventName: string, callback: () => void) {
    const callbacks = this.listeners.get(eventName) || [];
    callbacks.push(callback);
    this.listeners.set(eventName, callbacks);
    return this;
  }

  addTo(map: GoogleMapAdapter) {
    this.map = map;
    this.polyline.setMap(map.googleMap);
    return this;
  }

  remove() {
    this.polyline.setMap(null);
    this.map = null;
  }

  getBounds() {
    return buildGoogleBounds(this.latlngs);
  }

  setStyle(style: Record<string, any>) {
    this.polyline.setOptions({
      strokeColor: style['color'],
      strokeOpacity: style['opacity'],
      strokeWeight: style['weight'],
    });
  }

  bringToFront() {
    this.polyline.setOptions({ zIndex: 999 });
  }
}

class GoogleMapAdapter {
  googleMap: any;
  private listeners = new Map<string, Array<(event?: any) => void>>();
  private contextMenuItems: ContextMenuItem[];
  private contextMenuEl: HTMLDivElement | null = null;
  private container: HTMLElement;

  constructor(container: HTMLElement, contextMenuItems: ContextMenuItem[]) {
    this.container = container;
    this.contextMenuItems = contextMenuItems;
    const g = (window as any).google;
    this.googleMap = new g.maps.Map(container, {
      center: { lat: 48.86, lng: 2.34 },
      zoom: 10,
      disableDefaultUI: true,
      clickableIcons: false,
      gestureHandling: 'greedy',
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
    });

    this.googleMap.addListener('idle', () => this.emit('moveend'));
    this.googleMap.addListener('idle', () => this.emit('zoomend'));
    this.googleMap.addListener('rightclick', (event: any) => {
      const payload = this.decorateMapEvent(event);
      if (this.contextMenuItems.length) this.showContextMenu(event.domEvent, payload);
      this.emit('contextmenu', payload);
    });
    this.googleMap.addListener('click', () => this.hideContextMenu());
  }

  private decorateMapEvent(event: any) {
    return {
      latlng: withEquals({
        lat: event.latLng.lat(),
        lng: event.latLng.lng(),
      }),
      originalEvent: event,
    };
  }

  private emit(eventName: string, payload?: any) {
    (this.listeners.get(eventName) || []).forEach((listener) => listener(payload));
  }

  private showContextMenu(domEvent: MouseEvent, payload: any) {
    this.hideContextMenu();
    const menu = document.createElement('div');
    menu.className = 'map-contextmenu';
    menu.style.position = 'absolute';
    menu.style.left = `${domEvent.offsetX}px`;
    menu.style.top = `${domEvent.offsetY}px`;
    menu.style.zIndex = '50';

    this.contextMenuItems.forEach((item) => {
      const entry = document.createElement('a');
      entry.className = 'map-contextmenu-item';
      entry.href = '#';
      entry.textContent = item.text;
      entry.onclick = (event) => {
        event.preventDefault();
        this.hideContextMenu();
        item.callback?.(payload);
      };
      menu.appendChild(entry);
    });

    this.container.appendChild(menu);
    this.contextMenuEl = menu;
  }

  private hideContextMenu() {
    this.contextMenuEl?.remove();
    this.contextMenuEl = null;
  }

  on(eventNames: string, callback: (event?: any) => void) {
    eventNames
      .split(/\s+/)
      .filter(Boolean)
      .forEach((eventName) => {
        const callbacks = this.listeners.get(eventName) || [];
        callbacks.push(callback);
        this.listeners.set(eventName, callbacks);
      });
    return this;
  }

  setView(position: LatLngTuple | LatLngLiteral, zoom?: number) {
    const target = toLiteral(position);
    this.googleMap.setCenter(target);
    if (typeof zoom === 'number') this.googleMap.setZoom(zoom);
    return this;
  }

  flyTo(position: LatLngTuple | LatLngLiteral, zoom?: number) {
    const target = toLiteral(position);
    this.googleMap.panTo(target);
    if (typeof zoom === 'number') this.googleMap.setZoom(zoom);
    return this;
  }

  getBounds() {
    return this.googleMap.getBounds();
  }

  getCenter() {
    const center = this.googleMap.getCenter();
    return { lat: center.lat(), lng: center.lng() };
  }

  getZoom() {
    return this.googleMap.getZoom() || 0;
  }

  fitBounds(boundsInput: any, options?: { maxZoom?: number }) {
    const bounds = Array.isArray(boundsInput)
      ? buildGoogleBounds(boundsInput.map((point: any) => toLiteral(point)))
      : boundsInput;
    this.googleMap.fitBounds(bounds);
    if (typeof options?.maxZoom === 'number') {
      const g = (window as any).google;
      g.maps.event.addListenerOnce(this.googleMap, 'idle', () => {
        if ((this.googleMap.getZoom() || 0) > options.maxZoom!) {
          this.googleMap.setZoom(options.maxZoom);
        }
      });
    }
  }

  removeLayer(layer: any) {
    layer?.remove?.();
  }

  getContainer() {
    return this.container;
  }

  remove() {
    this.hideContextMenu();
    this.container.innerHTML = '';
  }
}

function buildGoogleBounds(points: LatLngLiteral[]) {
  const g = (window as any).google;
  const bounds = new g.maps.LatLngBounds();
  points.forEach((point) => bounds.extend(point));
  return bounds;
}

function htmlToElement(html: string, className = '') {
  const wrapper = document.createElement('div');
  if (className) wrapper.className = className;
  wrapper.innerHTML = html.trim();
  return (wrapper.firstElementChild as HTMLElement) || wrapper;
}

function createGoogleMarker(position: LatLngLiteral, html: string, options: Record<string, any> = {}) {
  return new GoogleMarker(position, htmlToElement(html), options);
}

export function createMap(contextMenuItems: ContextMenuItem[] = [], _tilelayer: string = DEFAULT_TILE_URL): MapInstance {
  const container = document.getElementById('map');
  if (!container) throw new Error('Map container not found');
  if (!isGoogleMapsReady()) throw new Error('Google Maps is not ready');
  return new GoogleMapAdapter(container, contextMenuItems);
}

export function createClusterGroup(): LayerGroupInstance {
  return new GoogleLayerGroup();
}

export function createFeatureGroup(): LayerGroupInstance {
  return new GoogleFeatureGroup();
}

export function createPolyline(latlngs: LatLngLiteral[], options: Record<string, any> = {}) {
  return new GooglePolyline(latlngs, options);
}

export function createHtmlMarker(position: LatLngLiteral, html: string, options: Record<string, any> = {}) {
  return createGoogleMarker(position, html, options);
}

export function buildBounds(points: LatLngLiteral[]) {
  return buildGoogleBounds(points);
}

function highlightedDotHtml(color: string, size: number = 16) {
  const glow = `0 0 0 4px rgba(255,255,255,0.95), 0 0 0 8px ${color}55, 0 0 18px ${color}cc`;
  return `
    <div
      style="
        width:${size}px;
        height:${size}px;
        border-radius:9999px;
        background:${color};
        border:2px solid #ffffff;
        box-shadow:${glow};
      "
    ></div>
  `;
}

function createHighlightedDotMarker(
  position: LatLngLiteral,
  color: string,
  size: number = 18,
  options: Record<string, any> = {},
) {
  const g = (window as any).google;
  const scale = Math.max(size / 2, 8);
  return createGoogleMarker(position, highlightedDotHtml(color, size), {
    ...options,
    icon: {
      path: g.maps.SymbolPath.CIRCLE,
      scale,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeOpacity: 1,
      strokeWeight: 4,
    },
    optimized: false,
  });
}

export function tripDayMarker(item: Partial<TripItem>): MarkerInstance {
  return createHighlightedDotMarker({ lat: item.lat!, lng: item.lng! }, '#22c55e', 18);
}

export function placeToDotMarker(place: Place): MarkerInstance {
  return createHighlightedDotMarker({ lat: place.lat!, lng: place.lng }, '#22c55e', 16);
}

export function toDotMarker(coords: LatLngTuple): MarkerInstance {
  return createHighlightedDotMarker({ lat: coords[0], lng: coords[1] }, '#22c55e', 16);
}

export function placeToMarker(
  place: Place,
  isLowNet: boolean = true,
  grayscale: boolean = false,
  gpxInBubble: boolean = false,
  rightClickFn: (() => void) | null = null,
): MarkerInstance {
  const marker = createHighlightedDotMarker(
    { lat: +place.lat, lng: +place.lng },
    '#22c55e',
    gpxInBubble ? 22 : 20,
    {
    title: place.name,
    riseOnHover: true,
    placeId: place.id,
    isDot: false,
    createdLowNet: isLowNet,
    createdGpxMode: gpxInBubble,
    imageId: place.image_id,
    category: place.category,
    },
  );
  if (rightClickFn) marker.on('contextmenu', () => rightClickFn());
  return marker;
}

export function gpxToPolyline(gpx: string) {
  const parser = new DOMParser();
  const gpxDoc = parser.parseFromString(gpx, 'application/xml');
  const trkpts = Array.from(gpxDoc.querySelectorAll('trkpt'));
  const latlngs = trkpts.map((pt) => ({
    lat: parseFloat(pt.getAttribute('lat')!),
    lng: parseFloat(pt.getAttribute('lon')!),
  }));
  return createPolyline(latlngs, { color: 'blue', weight: 4 });
}

export function isPointInBounds(lat: number, lng: number, bounds: ProviderBoundaries): boolean {
  if (!bounds || !bounds.northeast || !bounds.southwest) return false;
  const ne = bounds.northeast;
  const sw = bounds.southwest;
  if (lat < sw.lat || lat > ne.lat) return false;
  return sw.lng <= ne.lng ? lng >= sw.lng && lng <= ne.lng : lng >= sw.lng || lng <= ne.lng;
}

export function openNavigation(coordinates: LatLngLiteral[]) {
  if (!coordinates.length) return;
  let url = 'https://www.google.com/maps/dir/';
  if (coordinates.length === 1) url += '?api=1&destination=';
  url += coordinates.map((c) => `${c.lat},${c.lng}`).join('/');
  window.open(url, '_blank');
}

export function getGeolocationLatLng(): Promise<{ lat?: number; lng?: number; err?: string }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ err: 'Geolocation not supported in your browser' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position: GeolocationPosition) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (error) => {
        console.error(error);
        resolve({ err: `Error resolving your geolocation: ${error.message || 'check console for details'}` });
      },
      { enableHighAccuracy: true, timeout: 5000 },
    );
  });
}
