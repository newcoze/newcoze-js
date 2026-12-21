import { type TranscriptionsUpdateEvent } from '../resources/websockets/types';
import {
  type AIDenoiserProcessorLevel,
  type AIDenoiserProcessorMode,
} from './recorder/pcm-recorder';
import { type WebsocketOptions } from '../core';
import { type GetToken } from '..';

export interface WsToolsOptions {
  /** Personal Access Token (PAT) or OAuth2.0 token, or a function to get token */
  token: GetToken;
  /** Whether to enable debug mode */
  debug?: boolean;
  /** Custom headers */
  headers?: Headers | Record<string, unknown>;
  /** Whether Personal Access Tokens (PAT) are allowed in browser environments */
  allowPersonalAccessTokenInBrowser?: boolean;
  /** base websocket URL, default is wss://ws.coze.cn */
  baseWsURL?: string;
  /** websocket options */
  websocketOptions?: WebsocketOptions;
}

export interface WsSpeechClientOptions extends WsToolsOptions {
  entityType?: 'bot' | 'workflow';
  entityId?: string;
}

export interface AudioCaptureConfig {
  /**
   * en: Whether to enable noise suppression
   * zh: 是否启用降噪
   */
  noiseSuppression?: boolean;
  /**
   * en: Whether to enable echo cancellation
   * zh: 是否启用回声消除
   */
  echoCancellation?: boolean;
  /**
   * en: Whether to enable automatic gain control
   * zh: 是否启用自动增益控制
   */
  autoGainControl?: boolean;
}
export interface AIDenoisingConfig {
  /**
   * en: AI denoiser mode
   * - `NSNG`: Enable non-stationary noise suppression.
   * - `STATIONARY_NS`: Enable stationary noise suppression.
   * zh: AI 降噪
   * - `NSNG`: 启用非平稳噪声抑制
   * - `STATIONARY_NS`: 启用平稳噪声抑制
   */
  mode?: AIDenoiserProcessorMode;
  /**
   * en: AI denoiser level
   * - `SOFT`: (Recommended) Soft mode
   * - `AGGRESSIVE`: Aggressive mode
   * zh: AI 降噪等级
   * - `SOFT`: （推荐）舒缓降噪
   * - `AGGRESSIVE`: 激进降噪。将降噪强度提高到激进降噪会增大损伤人声的概率。
   */
  level?: AIDenoiserProcessorLevel;
  /**
   * en: The path to the AI denoiser assets, default is `/external`
   * zh: AI 降噪 wasm 文件路径，默认是 `/external`
   */
  assetsPath?: string;
}

export interface WavRecordConfig {
  /**
   * en: Whether to enable source record
   * zh: 是否启用源音频录制
   */
  enableSourceRecord: boolean;
  /**
   * en: Whether to enable denoise record
   * zh: 是否启用降噪后音频录制
   */
  enableDenoiseRecord: boolean;
}

export interface WsTranscriptionClientOptions extends WsToolsOptions {
  /**
   * en: Audio input device id
   * zh: 音频输入设备 ID
   */
  deviceId?: string;
  /**
   * en: Audio capture config
   * zh: 音频采集配置
   */
  audioCaptureConfig?: AudioCaptureConfig;
  /**
   * en: AI denoising config
   * zh: AI 降噪配置
   */
  aiDenoisingConfig?: AIDenoisingConfig;
  /**
   * en: Custom media stream track
   * zh: 自定义音频流
   */
  mediaStreamTrack?: MediaStreamTrack | (() => Promise<MediaStreamTrack>);
  /**
   * en: Audio record config, only effective when debug = true
   * zh: 音频录制配置，仅在 debug = true 时有效
   */
  wavRecordConfig?: WavRecordConfig;
  entityType?: 'bot' | 'workflow';
  entityId?: string;
  /**
   * en: Custom data payload for initial transcription update
   * zh: 初始语音识别更新的接口配置数据
   */
  transcriptionUpdateData?: TranscriptionsUpdateEvent['data'];
}

export type WsSimultInterpretationClientOptions = WsTranscriptionClientOptions;
