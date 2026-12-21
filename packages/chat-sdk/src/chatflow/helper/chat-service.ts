import {
  type RequestOptions,
  type StreamChatData,
  type ChatWorkflowReq,
  type CreateConversationReq,
} from '@coze/api';

import { getCdnUrl, logger } from '@/libs/utils';
import { SuggestPromoteInfo } from '@/libs/types/base/chat';
import {
  BgImageInfo,
  ChatInfo,
  ChatService,
  type ChatServiceProps,
} from '@/libs';

import { type IChatFlowProps } from '../type';
import { getConnectorId } from './get-connector-id';
import type {
  WorkflowInfoResp,
  BackgroundImageResp,
} from './chat-service-type';

// eslint-disable-next-line complexity
export const getCustomAppInfo = (chatFlowProps: IChatFlowProps) => {
  let bgInfo: BgImageInfo | undefined;
  if (chatFlowProps.areaUi?.bgInfo && chatFlowProps.areaUi?.bgInfo?.imgUrl) {
    bgInfo = {
      imgUrl: chatFlowProps.areaUi.bgInfo.imgUrl,
      themeColor: chatFlowProps.areaUi.bgInfo.themeColor,
      gradientPosition: {
        left: 0,
        right: 0,
      },
      canvasPosition: {
        width: 0,
        height: 0,
        left: 0,
        top: 0,
      },
    };
  }
  return {
    name: chatFlowProps?.name,
    icon_url: chatFlowProps?.iconUrl,
    onboarding_info: {
      prologue: chatFlowProps?.onBoarding?.prologue || '',
      suggested_questions: chatFlowProps?.onBoarding?.suggestions || [],
    },
    description: chatFlowProps?.desc,
    suggestPromoteInfo: chatFlowProps?.suggestPromoteInfo,
    bgInfo: bgInfo
      ? {
          pc: bgInfo,
          mobile: bgInfo,
        }
      : undefined,
  };
};

// eslint-disable-next-line complexity
export const getBgInfo = (
  resp?: BackgroundImageResp,
): BgImageInfo | undefined => {
  if (resp?.image_url) {
    return {
      canvasPosition: {
        height: resp.canvas_position?.height || 0,
        left: resp.canvas_position?.left || 0,
        top: resp.canvas_position?.top || 0,
        width: resp.canvas_position?.width || 0,
      },
      gradientPosition: {
        left: resp.gradient_position?.left || 0,
        right: resp.gradient_position?.right || 0,
      },
      imgUrl: resp.image_url || resp.origin_image_url || '',
      themeColor: resp.theme_color || '',
    };
  }
};
// eslint-disable-next-line complexity
export const combineRequestOptions = (
  workflowData?: WorkflowInfoResp['role'],
  chatFlowProps?: IChatFlowProps,
) => {
  const appInfoResult: Partial<ChatInfo> = {
    name: workflowData?.name || chatFlowProps?.defaultName || '',
    icon_url:
      workflowData?.avatar?.image_url || chatFlowProps?.defaultIconUrl || '',
    description: '',
    create_time: 0,
    update_time: 0,
    version: '',
  };
  appInfoResult.onboarding_info = {
    prologue: workflowData?.onboarding_info?.prologue || '',
    display_all_suggestions:
      workflowData?.onboarding_info?.display_all_suggestions,
    suggested_questions:
      workflowData?.onboarding_info?.suggested_questions?.filter(
        item => !!item,
      ) || [],
  };
  appInfoResult.suggestPromoteInfo = workflowData?.suggest_reply_info
    ? {
        suggestReplyMode: workflowData?.suggest_reply_info?.suggest_reply_mode,
        customizedSuggestPrompt:
          workflowData?.suggest_reply_info?.customized_suggest_prompt,
      }
    : undefined;
  appInfoResult.bgInfo = {
    pc: getBgInfo(workflowData?.background_image_info?.web_background_image),
    mobile: getBgInfo(
      workflowData?.background_image_info?.mobile_background_image,
    ),
  };
  appInfoResult.voiceInfo = {
    isTextToVoiceEnable: workflowData?.audio_config?.is_text_to_voice_enable,
    voiceConfigMap: workflowData?.audio_config?.voice_config_map,
  };
  appInfoResult.inputMode = {
    default: workflowData?.user_input_config?.default_input_mode,
  };
  return appInfoResult;
};

export class ChatFlowService extends ChatService {
  private chatFlowProps: IChatFlowProps;
  constructor(props: ChatServiceProps, chatFlowProps: IChatFlowProps) {
    super(props);
    this.chatFlowProps = chatFlowProps;
  }
  updateChatFlowProps(chatFlowProps: IChatFlowProps) {
    this.chatFlowProps = chatFlowProps;
  }
  async createNewConversation() {
    return this._createNewConversation(false);
  }
  // eslint-disable-next-line complexity
  async getAppInfo() {
    const connectorId = getConnectorId(this.chatFlowProps);
    const workflowRes = this.chatFlowProps?.workflow?.id
      ? await this.apiClient
          ?.get<unknown, { data: WorkflowInfoResp }>(
            `/v1/workflows/${this.chatFlowProps?.workflow?.id}?${[
              `connector_id=${connectorId}`,
              `is_debug=${this.chatFlowProps?.mode === 'draft' ? 'true' : ''}`,
              `caller=${this.chatFlowProps?.caller || ''}`,
            ].join('&')}`,
          )
          .catch(error => {
            logger.debug('Get Workflow Info error: ', error);
            return undefined;
          })
      : undefined;
    const workflowData = workflowRes?.data?.role;
    logger.debug('Get Workflow Info: ', { workflowRes });
    const appInfo = combineRequestOptions(workflowData);
    if (this.chatFlowProps?.workflow?.id && !appInfo.icon_url) {
      appInfo.icon_url = getCdnUrl(
        this.chatFlowProps.setting?.cdnBaseUrlPath,
        'assets/imgs/chatflow-logo.png',
      );
    }

    logger.debug('Get Workflow Info(Combine):', appInfo);
    return {
      appId: this.appId,
      type: this.chatType,
      ...appInfo,
    };
  }
  getOrCreateConversationId() {
    return this._createNewConversation(true);
  }
  private async _createNewConversation(isCreateNew = false) {
    const { id: conversationId, last_section_id: sectionId = '' } =
      await this.apiClient.conversations.create({
        conversation_name: this.chatFlowProps?.conversationName,
        get_or_create: isCreateNew,
        workflow_id: this.chatFlowProps?.workflow?.id,
        draft_mode: this.chatFlowProps?.mode === 'draft',
        connector_id: getConnectorId(this.chatFlowProps),
      } as unknown as CreateConversationReq);
    return { conversationId, sectionId };
  }
  // eslint-disable-next-line complexity
  asyncChat(
    params: Omit<ChatWorkflowReq, 'workflow_id'> & {
      workflow_id?: string;
      connector_id?: string;
      suggestPromoteInfo?: SuggestPromoteInfo;
    },
    options?: RequestOptions,
  ): AsyncIterable<StreamChatData> {
    const bodyData: Record<string, unknown> = {};
    bodyData.additional_messages = params.additional_messages || [];
    bodyData.conversation_id = params.conversation_id;

    bodyData.workflow_id = this.chatFlowProps?.workflow?.id;
    bodyData.parameters = this.chatFlowProps?.workflow?.parameters;
    bodyData.execute_mode =
      this.chatFlowProps?.mode === 'draft' ? 'DEBUG' : undefined;

    bodyData.connector_id = getConnectorId(this.chatFlowProps);
    bodyData.ext = {
      _caller: this.chatFlowProps?.caller,
      enable_card: 'true',
    };
    bodyData.suggest_reply_info = params.suggestPromoteInfo
      ? {
          suggest_reply_mode: params.suggestPromoteInfo?.suggestReplyMode,
          customized_suggest_prompt:
            params.suggestPromoteInfo?.customizedSuggestPrompt,
        }
      : undefined;
    const optionNew = options || {};
    optionNew.headers = {
      ...(options?.headers || {}),
      ...(this.chatFlowProps?.workflow?.header || {}),
    };
    return this.apiClient.workflows.chat.stream(
      bodyData as unknown as ChatWorkflowReq,
      optionNew,
    );
  }
}
