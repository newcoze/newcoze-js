// Common types (not exported)
interface BaseEvent {
  /** Client/Server generated unique ID */
  id: string;
  /** Event type */
  event_type: WebsocketsEventType;
}

type BaseEventWithDetail = BaseEvent & {
  /** Detailed information object */
  detail: EventDetail;
};

interface MessageData {
  /** Message ID */
  id: string;
  /** Conversation ID */
  conversation_id: string;
  /** Chat ID */
  chat_id: string;
  /** Additional metadata */
  meta_data: Record<string, string>;
  /** Message sender role */
  role: 'user' | 'assistant';
  /** Message content */
  content: string;
  /** Content type */
  content_type: 'text' | 'object_string' | 'card' | 'audio';
  /** Message type */
  type:
    | 'question'
    | 'answer'
    | 'function_call'
    | 'tool_output'
    | 'tool_response'
    | 'follow_up'
    | 'verbose';
}

// Keep all existing exports but use the base types where applicable
export enum WebsocketsEventType {
  // Common
  /** SDK error */
  CLIENT_ERROR = 'client_error',
  /** Connection closed */
  CLOSED = 'closed',
  /** All events */
  ALL = 'all',

  // Error
  /** Received error event */
  ERROR = 'error',

  // v1/audio/speech
  /** Send text to server */
  INPUT_TEXT_BUFFER_APPEND = 'input_text_buffer.append',
  /** No text to send, after audio all received, can close connection */
  INPUT_TEXT_BUFFER_COMPLETE = 'input_text_buffer.complete',
  /** Send speech config to server */
  SPEECH_UPDATE = 'speech.update',
  /** Received `speech.updated` event */
  SPEECH_UPDATED = 'speech.updated',
  /** After speech created */
  SPEECH_CREATED = 'speech.created',
  /** Received `input_text_buffer.complete` event */
  INPUT_TEXT_BUFFER_COMPLETED = 'input_text_buffer.completed',
  /** Received `speech.update` event */
  SPEECH_AUDIO_UPDATE = 'speech.audio.update',
  /** All audio received, can close connection */
  SPEECH_AUDIO_COMPLETED = 'speech.audio.completed',

  // v1/audio/transcriptions
  /** Send audio to server */
  INPUT_AUDIO_BUFFER_APPEND = 'input_audio_buffer.append',
  /** No audio to send, after text all received, can close connection */
  INPUT_AUDIO_BUFFER_COMPLETE = 'input_audio_buffer.complete',
  /** Send transcriptions config to server */
  TRANSCRIPTIONS_UPDATE = 'transcriptions.update',
  /** Send `input_audio_buffer.clear` event */
  INPUT_AUDIO_BUFFER_CLEAR = 'input_audio_buffer.clear', // TODO add
  /** After transcriptions created */
  TRANSCRIPTIONS_CREATED = 'transcriptions.created',
  /** Received `input_audio_buffer.complete` event */
  INPUT_AUDIO_BUFFER_COMPLETED = 'input_audio_buffer.completed',
  /** Received `transcriptions.update` event */
  TRANSCRIPTIONS_MESSAGE_UPDATE = 'transcriptions.message.update',
  /** All audio received, can close connection */
  TRANSCRIPTIONS_MESSAGE_COMPLETED = 'transcriptions.message.completed',
  /** Received `input_audio_buffer.cleared` event */
  INPUT_AUDIO_BUFFER_CLEARED = 'input_audio_buffer.cleared', // TODO add
  /** Received `transcriptions.updated` event */
  TRANSCRIPTIONS_UPDATED = 'transcriptions.updated', // TODO add

  // v1/audio/simult_interpretation
  SIMULT_INTERPRETATION_UPDATE = 'simult_interpretation.update',
  SIMULT_INTERPRETATION_CREATED = 'simult_interpretation.created',
  SIMULT_INTERPRETATION_UPDATED = 'simult_interpretation.updated',
  SIMULT_INTERPRETATION_AUDIO_DELTA = 'simult_interpretation.audio.delta',
  SIMULT_INTERPRETATION_TRANSCRIPTION_DELTA = 'simult_interpretation.transcription.delta',
  SIMULT_INTERPRETATION_TRANSLATION_DELTA = 'simult_interpretation.translation.delta',
  SIMULT_INTERPRETATION_MESSAGE_COMPLETED = 'simult_interpretation.message.completed',
}

export interface EventDetail {
  /** Log ID for this request. If you encounter errors and repeated retries fail, you can contact the Coze team with this logid and error code for assistance. */
  logid: string;
  respond_at?: string;
}

export interface CommonErrorEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.ERROR;
  data: {
    code: number;
    msg: string;
  };
}

export interface AudioConfig {
  /** Input audio format, supports pcm/wav/ogg */
  format?: 'pcm' | 'wav' | 'ogg';
  /** Input audio codec, supports pcm/opus/g711a/g711u */
  codec?: AudioCodec;
  /** Input audio sample rate, default 24000 */
  sample_rate?: number;
  /** Number of audio channels, default 1 (mono) */
  channel?: number;
  /** Audio bit depth, default 16 */
  bit_depth?: number;
}

export type AudioCodec = 'pcm' | 'opus' | 'g711a' | 'g711u';

// Audio related base types
interface AudioBuffer {
  /** Base64 encoded audio data */
  delta: string;
}

export interface InputAudioBufferAppendEvent extends BaseEvent {
  event_type: WebsocketsEventType.INPUT_AUDIO_BUFFER_APPEND;
  data: AudioBuffer;
}

export interface InputAudioBufferCompleteEvent extends BaseEvent {
  event_type: WebsocketsEventType.INPUT_AUDIO_BUFFER_COMPLETE;
}

export interface TranscriptionsUpdateEvent extends BaseEvent {
  event_type: WebsocketsEventType.TRANSCRIPTIONS_UPDATE;
  data: {
    input_audio?: AudioConfig;
  };
}

export interface TranscriptionsCreatedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.TRANSCRIPTIONS_CREATED;
}

export interface InputAudioBufferCompletedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.INPUT_AUDIO_BUFFER_COMPLETED;
}

export interface TranscriptionsMessageUpdateEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.TRANSCRIPTIONS_MESSAGE_UPDATE;
  data: MessageData;
}

export interface TranscriptionsMessageCompletedEvent
  extends BaseEventWithDetail {
  event_type: WebsocketsEventType.TRANSCRIPTIONS_MESSAGE_COMPLETED;
  data: {
    content: string;
  };
}

export interface InputAudioBufferClearedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.INPUT_AUDIO_BUFFER_CLEARED;
}

export interface TranscriptionsUpdatedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.TRANSCRIPTIONS_UPDATED;
  data: {
    input_audio: Required<AudioConfig>;
  };
}

export interface InputTextBufferAppendEvent extends BaseEvent {
  event_type: WebsocketsEventType.INPUT_TEXT_BUFFER_APPEND;
  data: {
    delta: string;
  };
}

export interface InputTextBufferCompleteEvent extends BaseEvent {
  event_type: WebsocketsEventType.INPUT_TEXT_BUFFER_COMPLETE;
}

export interface SpeechUpdateEvent extends BaseEvent {
  event_type: WebsocketsEventType.SPEECH_UPDATE;
  data?: {
    output_audio?: OutputAudio;
  };
}

export interface SpeechUpdatedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SPEECH_UPDATED;
  data: {
    output_audio: Required<OutputAudio>;
  };
}

export interface SpeechCreatedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SPEECH_CREATED;
}

export interface InputTextBufferCompletedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.INPUT_TEXT_BUFFER_COMPLETED;
}

export interface SpeechAudioUpdateEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SPEECH_AUDIO_UPDATE;
  data: {
    delta: string;
  };
}

export interface SpeechAudioCompletedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SPEECH_AUDIO_COMPLETED;
}

// Common events
export interface ClientErrorEvent extends BaseEvent {
  event_type: WebsocketsEventType.CLIENT_ERROR;
  data: {
    code: number;
    msg: string;
  };
}

export interface ClosedEvent extends BaseEvent {
  event_type: WebsocketsEventType.CLOSED;
}

export interface InputAudioBufferClearEvent extends BaseEvent {
  event_type: WebsocketsEventType.INPUT_AUDIO_BUFFER_CLEAR;
}

export interface InputAudioBufferCompleteEvents extends BaseEvent {
  event_type: WebsocketsEventType.INPUT_AUDIO_BUFFER_COMPLETE;
}

interface OutputAudio {
  /** Output audio codec */
  codec?: 'pcm' | 'opus' | 'g711a' | 'g711u';
  pcm_config?: {
    sample_rate?: number;
  };
  opus_config?: {
    /**输出 opus 的采样率，默认 24000。 */
    sample_rate?: number;
    /**输出 opus 的码率，默认 48000。 */
    bitrate?: number;
    /**输出 opus 是否使用 CBR 编码，默认为 false。 */
    use_cbr?: boolean;
    /**输出 opus 的帧长，默认是 10。 */
    frame_size_ms?: number;
  };
  /**输出音频的语速，取值范围 [-50, 100]，默认为 0。-50 表示 0.5 倍速，100 表示 2 倍速。 */
  speech_rate?: number;
  voice_id?: string;
  /** 输出语音的情感配置 */
  emotion_config?: {
    /** 情感 */
    emotion?: string;
    /** 情绪值 */
    emotion_scale?: number;
  };
}

interface TranslateConfig {
  hot_words?: string[]; // 热词
  glossary?: {
    // 示例
    original: string;
    translation: string;
  }[];
  from: string; // 现在只支持 en/zh
  to: string; // 现在只支持 en/zh
}

export interface SimultInterpretationUpdateEvent extends BaseEvent {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_UPDATE;
  data: {
    input_audio?: AudioConfig;
    output_audio?: OutputAudio;
    translate_config?: TranslateConfig;
  };
}

export interface SimultInterpretationCreatedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_CREATED;
}

export interface SimultInterpretationUpdatedEvent extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_UPDATED;
  data: {
    input_audio: Required<AudioConfig>;
    output_audio: Required<OutputAudio>;
    translate_config: Required<TranslateConfig>;
  };
}

export interface SimultInterpretationAudioDeltaEvent
  extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_AUDIO_DELTA;
  data: {
    delta: string;
  };
}

export interface SimultInterpretationTranscriptionDeltaEvent
  extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_TRANSCRIPTION_DELTA;
  data: {
    delta: string;
  };
}

export interface SimultInterpretationTranslationDeltaEvent
  extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_TRANSLATION_DELTA;
  data: {
    delta: string;
  };
}
export interface SimultInterpretationMessageCompletedEvent
  extends BaseEventWithDetail {
  event_type: WebsocketsEventType.SIMULT_INTERPRETATION_MESSAGE_COMPLETED;
}
