import { Category, Place } from './poi';

export interface Settings {
  username: string;
  map_lat: number;
  map_lng: number;
  currency: string;
  do_not_display: string[];
  tile_layer?: string;
  mode_low_network?: boolean;
  mode_dark?: boolean;
  mode_gpx_in_place?: boolean;
  totp_enabled?: boolean;
  google_apikey?: string | null;
  mode_display_visited?: boolean;
  mode_map_position?: boolean;
  api_token?: boolean;
  map_provider?: string;
  duplicate_dist?: number;
  is_admin?: boolean;
  language?: string;
  telegram_enabled?: boolean;
  telegram_bot_id?: string | null;
  telegram_bot_token?: string | null;
  telegram_chat_id?: string | null;
  ai_enabled?: boolean;
  ai_provider?: string | null;
  ai_base_url?: string | null;
  ai_api_key?: string | null;
  ai_model?: string | null;
}

export interface TelegramStatus {
  enabled: boolean;
  configured: boolean;
  connected: boolean;
  bot_id?: string | null;
  chat_id?: string | null;
  bind_code?: string | null;
  bind_code_expires?: string | null;
}

export interface TelegramBindResponse {
  bind_code: string;
  expires: string;
  bot_username?: string | null;
  webhook_url: string;
}

export interface AiTestResponse {
  ok: boolean;
  model: string;
  message: string;
}

export interface ImportResponse {
  places: Place[];
  categories: Category[];
  settings: Settings;
}

export interface Backup {
  id: number;
  status: string;
  user: string;
  filename?: string;
  file_size?: number;
  completed_at?: string;
  created_at?: string;
  error_message?: string;
}
