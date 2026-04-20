export interface Category {
  id: number;
  name: string;
  image_id: number;
  image: string;
  color?: string;
}

export interface Place {
  id: number;
  name: string;
  lat: number;
  lng: number;
  place: string;
  category: Category;
  category_id?: number;

  user?: string;
  gpx?: string;
  image?: string;
  image_id?: number;
  price?: number;
  description?: string;
  activities?: string;
  duration?: number;
  visit_start_date?: string;
  visit_end_date?: string;
  visit_start_time?: string;
  visit_end_time?: string;
  allowdog?: boolean;
  visited?: boolean;
  favorite?: boolean;
  restroom?: boolean;
}

export interface ProviderBoundaries {
  northeast: { lat: number; lng: number };
  southwest: { lat: number; lng: number };
}
