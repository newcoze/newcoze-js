import type { BgImageInfoMap } from './ui';
export enum ChatType {
  Bot = 'bot',
  App = 'App',
}
export interface VoiceInfo {
  isTextToVoiceEnable?: boolean;
  voiceConfigMap?: Record<
    string,
    {
      voice_id: string;
      name: string;
    }
  >;
}
export interface SuggestPromoteInfo {
  customizedSuggestPrompt?: string;
  suggestReplyMode?: number;
}
export interface ChatInfo {
  appId: string;
  type: ChatType;
  name?: string;
  description?: string;
  icon_url?: string;
  create_time?: number;
  update_time?: number;
  version?: string;
  bgInfo?: BgImageInfoMap;
  onboarding_info?: {
    prologue?: string;
    display_all_suggestions?: boolean;
    suggested_questions?: string[];
  };
  suggestPromoteInfo?: SuggestPromoteInfo;
  voiceInfo?: VoiceInfo;
  inputMode?: {
    default?: number;
  };
}
