export type MetaDataType = Record<string, string>;

export interface Usage {
  input_count: number;
  output_count: number;
  token_count: number;
}

export interface InterruptData {
  event_id: string;
  type: number;
  data?: string;
  required_parameters?: Record<string, unknown>;
}

export enum RoleType {
  User = 'user',
  Assistant = 'assistant',
}

/** `text` for plain input, `object_string` for a JSON array of rich items. */
export type ContentType = 'text' | 'object_string';

/** Message kinds returned by the OpenAPI v1 conversation stream. */
export type MessageType = 'question' | 'answer' | 'follow_up';

export type ObjectStringItem =
  | { type: 'text'; text: string }
  | { type: 'file'; file_url: string }
  | { type: 'image'; file_url: string };

export interface ChatInputMessage {
  content: string | ObjectStringItem[];
  content_type?: ContentType;
  meta_data?: MetaDataType;
}

export const normalizeChatInputMessage = (
  message: ChatInputMessage | string,
): { content: string; content_type: ContentType; meta_data?: MetaDataType } => {
  if (typeof message === 'string') {
    return { content: message, content_type: 'text' };
  }
  if (Array.isArray(message.content)) {
    return {
      content: JSON.stringify(message.content),
      content_type: message.content_type ?? 'object_string',
      ...(message.meta_data ? { meta_data: message.meta_data } : {}),
    };
  }
  return {
    content: message.content,
    content_type: message.content_type ?? 'text',
    ...(message.meta_data ? { meta_data: message.meta_data } : {}),
  };
};

export enum ChatStatus {
  CREATED = 'created',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REQUIRES_ACTION = 'requires_action',
  CANCELED = 'canceled',
  UNKNOWN = 'unknown',
}

export interface CreateChatData {
  id: string;
  conversation_id: string;
  workflow_id: string;
  section_id: string;
  execute_id?: string;
  status: ChatStatus;
  created_at?: number;
  completed_at?: number;
  failed_at?: number;
  meta_data?: MetaDataType;
  last_error?: {
    code: number;
    msg: string;
  };
  usage?: Usage;
}

export enum ChatEventType {
  CONVERSATION_CHAT_CREATED = 'conversation.chat.created',
  CONVERSATION_CHAT_IN_PROGRESS = 'conversation.chat.in_progress',
  CONVERSATION_CHAT_COMPLETED = 'conversation.chat.completed',
  CONVERSATION_CHAT_FAILED = 'conversation.chat.failed',
  CONVERSATION_CHAT_REQUIRES_ACTION = 'conversation.chat.requires_action',
  CONVERSATION_MESSAGE_DELTA = 'conversation.message.delta',
  CONVERSATION_MESSAGE_COMPLETED = 'conversation.message.completed',
  DONE = 'done',
  ERROR = 'error',
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  chat_id: string;
  workflow_id: string;
  section_id: string;
  meta_data?: MetaDataType;
  role: RoleType;
  content: string;
  content_type: ContentType;
  created_at?: number;
  updated_at?: number;
  type: MessageType;
  reasoning_content?: string;
}

export type StreamChatData =
  | {
      event:
        | ChatEventType.CONVERSATION_CHAT_CREATED
        | ChatEventType.CONVERSATION_CHAT_IN_PROGRESS
        | ChatEventType.CONVERSATION_CHAT_COMPLETED
        | ChatEventType.CONVERSATION_CHAT_FAILED
        | ChatEventType.CONVERSATION_CHAT_REQUIRES_ACTION;
      data: CreateChatData;
    }
  | {
      event:
        | ChatEventType.CONVERSATION_MESSAGE_DELTA
        | ChatEventType.CONVERSATION_MESSAGE_COMPLETED;
      data: ChatMessage;
    }
  | { event: ChatEventType.DONE; data: { debug_url?: string } | '[DONE]' }
  | {
      event: ChatEventType.ERROR;
      data: { code: number | string; msg: string; debug_url?: string };
    };
