import type {
  ListMessageData,
  CreateFileReq,
  RequestOptions,
  FileObject,
  ChatWorkflowReq,
  StreamChatData,
  CozeAPI,
} from '@coze/api';

import { logger, MiniChatError, MiniCozeApi } from '@/libs/utils';
import { SuggestPromoteInfo } from '@/libs/types/base/chat';
import { IChatService, ChatServiceProps } from '@/libs/types';
import type { ChatInfo, ChatType } from '@/libs/types';

const MESSAGE_LIST_NUM = 20;

export class ChatService implements IChatService {
  protected apiClient: CozeAPI;
  protected connectorId: string;
  protected appId: string;
  protected chatType: ChatType;

  constructor({ apiClient, connectorId, appId, chatType }: ChatServiceProps) {
    this.apiClient = apiClient;
    this.connectorId = connectorId || '999';
    this.appId = appId;
    this.chatType = chatType;
  }
  async createNewConversation() {
    const { id: conversationId, last_section_id: sectionId = '' } =
      await this.apiClient.conversations.create({
        // @ts-expect-error -- linter-disable-autofix
        connector_id: this.connectorId,
      });
    return { conversationId, sectionId };
  }
  async createNewSection(conversationId: string) {
    const { id: sectionId } = await this.apiClient.conversations.clear(
      conversationId || '',
    );
    return { sectionId };
  }
  async getAppInfo(): Promise<ChatInfo> {
    return {
      appId: this.appId,
      type: this.chatType,
    };
  }
  async getOrCreateConversationId() {
    const { data: conversationRes } = (await this.apiClient.get(
      '/v1/conversations',
      {
        connector_id: this.connectorId,
        page_num: 1,
        page_size: 1,
      },
    )) as {
      data: {
        conversations: {
          id: string;
          last_section_id: string;
        }[];
      };
    };
    const { id: conversationId, last_section_id: sectionId } =
      conversationRes?.conversations?.[0] || {};
    if (!conversationId) {
      return await this.createNewConversation();
    }
    return { conversationId, sectionId };
  }
  async getMessageList({
    conversationId,
    prevCursorId,
    limit = MESSAGE_LIST_NUM,
  }: {
    conversationId: string;
    prevCursorId?: string;
    limit?: number;
  }) {
    try {
      const resMessage = await this.apiClient.conversations.messages.list(
        conversationId,
        {
          after_id: prevCursorId || undefined,
          limit,
        },
      );
      return getFormatMessageListInfo(resMessage);
    } catch (error) {
      logger.error('Get Message Error', error);
      return {
        prevCursorId: undefined,
        nextCursorId: undefined,
        prevHasMore: false,
        nextHasMore: false,
        messages: [],
        error: new MiniChatError(-1, 'Get Message Error'),
      };
    }

    function getFormatMessageListInfo(resMessage: ListMessageData) {
      const {
        first_id: nextCursorId,
        last_id: prevCursorIdNew,
        has_more: prevHasMore,
        data: messageList,
      } = resMessage;
      return {
        prevCursorId: prevCursorIdNew,
        nextCursorId,
        prevHasMore,
        nextHasMore: false,
        messages: messageList.reverse(),
      };
    }
  }
  asyncChat(
    params: Omit<ChatWorkflowReq, 'workflow_id'> & {
      workflow_id?: string;
      connector_id?: string;
      suggestPromoteInfo?: SuggestPromoteInfo;
    },
    options?: RequestOptions,
  ): AsyncIterable<StreamChatData> {
    return this.apiClient.workflows.chat.stream(
      {
        ...params,
        workflow_id: params.workflow_id || this.appId,
      } as ChatWorkflowReq,
      options,
    );
  }
  upload(params: CreateFileReq, options?: RequestOptions): Promise<FileObject> {
    return this.apiClient.files.upload(params, options);
  }
  async translation(params: CreateFileReq, options?: RequestOptions) {
    // @ts-expect-error -- linter-disable-autofix
    return await this.apiClient.audio.transcriptions(params, options);
  }
  async audioSpeech(params: {
    input: string;
    voice_id: string;
    response_format?: 'wav' | 'pcm' | 'ogg' | 'opus' | 'mp3';
    speed?: number;
    sample_rate?: number;
  }) {
    return await this.apiClient.audio.speech.create(params);
  }
  async handleErrorCode(code: number) {
    const apiClient = this.apiClient as MiniCozeApi;
    if (apiClient.isAuthErrorCode(code)) {
      return await apiClient.refreshToken(apiClient.token as string);
    }
    return '';
  }
}
