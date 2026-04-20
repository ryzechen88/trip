import { Injectable, signal, computed } from '@angular/core';
import { computeDistLatLng } from '../shared/utils';
import { RouteData, RouteStyle, RoutingProfile } from '../types/provider';
import {
  LatLngTuple,
  LayerGroupInstance,
  MarkerInstance,
  buildBounds,
  createFeatureGroup,
  createHtmlMarker,
  createPolyline,
} from '../shared/map';

const HIGHLIGHT_COLORS = [
  '#e6194b',
  '#2c8638',
  '#4363d8',
  '#9a6324',
  '#b56024',
  '#911eb4',
  '#268383',
  '#cb2ac3',
  '#617f06',
  '#906e6e',
  '#008080',
  '#856e93',
  '#7a7a00',
];

@Injectable({
  providedIn: 'root',
})
export class RouteManagerService {
  routes = signal<Map<string, RouteData>>(new Map());
  availableColors = computed(() => {
    const usedColors = new Set(Array.from(this.routes().values()).map((route) => route.color));
    return HIGHLIGHT_COLORS.filter((color) => !usedColors.has(color));
  });

  profileIcons = {
    car: '🚗',
    foot: '🚶',
  };

  getProfile(from: LatLngTuple, to: LatLngTuple): RoutingProfile {
    const d = computeDistLatLng(from[0], from[1], to[0], to[1]);
    return d > 5 ? 'car' : 'foot';
  }

  addRoute(routeData: Omit<RouteData, 'layer' | 'color'>): LayerGroupInstance {
    const { id, coordinates, distance, duration, profile } = routeData;

    if (this.routes().has(id)) this.removeRoute(id);
    const availableColors = this.availableColors();
    let color: string;
    if (availableColors.length > 0) {
      const randomIndex = Math.floor(Math.random() * availableColors.length);
      color = availableColors[randomIndex];
    } else {
      const randomIndex = Math.floor(Math.random() * HIGHLIGHT_COLORS.length);
      color = HIGHLIGHT_COLORS[randomIndex];
    }

    const icon = this.profileIcons[profile];
    const layer = this.createRouteLayer(
      { coordinates: coordinates, type: 'LineString' },
      distance,
      duration,
      { color, icon },
      () => this.removeRoute(id),
    );
    this.routes.update((routes) => {
      const newRoutes = new Map(routes);
      newRoutes.set(id, { ...routeData, layer, color });
      return newRoutes;
    });

    return layer;
  }

  removeRoute(id: string): void {
    const route = this.routes().get(id);
    if (!route) return;
    route.layer.remove();
    this.routes.update((routes) => {
      const newRoutes = new Map(routes);
      newRoutes.delete(id);
      return newRoutes;
    });
  }

  clearAll(): void {
    this.routes().forEach((route) => route.layer.remove());
    this.routes.set(new Map());
  }

  getRoute(id: string): RouteData | undefined {
    return this.routes().get(id);
  }

  createRouteLayer(
    geoJson: any,
    distance: number,
    duration: number,
    style: RouteStyle,
    onRemove: () => void,
  ): LayerGroupInstance {
    const routeGroup = createFeatureGroup();
    const latlngs = geoJson.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng }));
    const polyline = createPolyline(latlngs, {
      color: style.color,
      weight: 4,
      opacity: 0.7,
    });
    routeGroup.addLayer(polyline);
    const badge = this.createRouteBadge(geoJson.coordinates, distance, duration, style, onRemove);
    routeGroup.addLayer(badge);
    const highlightRoute = () => {
      polyline.bringToFront?.();
      polyline.setStyle?.({ weight: 8, opacity: 1.0 });
      badge.setZIndexOffset(1000);
    };

    const resetRoute = () => {
      polyline.setStyle?.({ weight: 4, opacity: 0.7 });
      badge.setZIndexOffset(0);
    };

    badge.on('mouseover', highlightRoute);
    polyline.on('mouseover', highlightRoute);
    badge.on('mouseout', resetRoute);
    polyline.on('mouseout', resetRoute);
    (routeGroup as any).bounds = buildBounds(latlngs);
    return routeGroup;
  }

  createRouteBadge(
    coordinates: [number, number][],
    distance: number,
    duration: number,
    style: RouteStyle,
    onRemove: () => void,
  ): MarkerInstance {
    const midIndex = Math.floor(coordinates.length / 2);
    const [lng, lat] = coordinates[midIndex];

    const distanceText = this.formatDistance(distance);
    const durationText = this.formatDuration(duration);
    const badge: any = createHtmlMarker(
      { lat, lng },
      `
        <div class="routing-badge">
          <div class="routing-badge-content" style="background: ${style.color}">
            <span>${style.icon} ${durationText} • ${distanceText}</span>
            <button class="routing-delete-btn" type="button"><i class="pi pi-times"></i></button>
          </div>
        </div>
      `,
      { zIndexOffset: 1001 },
    );
    badge.on('add', () => {
      const element = badge.getElement?.() as HTMLElement | null;
      const deleteBtn = element?.querySelector('.routing-delete-btn') as HTMLButtonElement | null;
      if (!deleteBtn) return;
      deleteBtn.onclick = (e) => {
        e.stopPropagation();
        onRemove();
      };
    });
    return badge;
  }

  formatDistance(meters: number): string {
    const km = meters / 1000;
    return km >= 1 ? `${km.toFixed(1)} km` : `${meters.toFixed(0)} m`;
  }

  formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);

    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
    }

    return minutes > 0 ? `${minutes}m` : `${seconds}s`;
  }

  createRouteId(from: LatLngTuple, to: LatLngTuple, profile: string): string {
    return `${profile}_${from[0].toFixed(6)}-${from[1].toFixed(6)}_${to[0].toFixed(6)}-${to[1].toFixed(6)}`;
  }
}
