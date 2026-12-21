<template>
  <view class="index">
    <view class="header">
      <text class="title">Coze.js API 示例</text>
      <button class="back-button" @click="goBack">返回首页</button>
    </view>

    <button @click="handleWorkflow">workflow</button>
    <button
      :disabled="!workflowIsResponsing"
      style="color: black; margin-top: 10px"
      @click="handleWorkflowAbort"
    >
      abort
    </button>
    <text>{{ workflowStreamingMessage }}</text>

    <view class="upload-section">
      <button @click="chooseImage">Image Upload</button>
      <text v-if="fileId">File ID: {{ fileId }}</text>
      <image
        v-if="imagePath"
        :src="imagePath"
        mode="aspectFit"
        class="preview-image"
      ></image>
    </view>
  </view>
</template>

<script>
import { useWorkflow } from '../../composables/use-workflow';
import { useFileUpload } from '../../composables/use-file-upload';

export default {
  setup() {
    const {
      streamingMessage: workflowStreamingMessage,
      isResponsing: workflowIsResponsing,
      handleWorkflow,
      handleAbort: handleWorkflowAbort,
    } = useWorkflow();

    const { fileId, imagePath, isUploading, chooseImage } = useFileUpload();

    // 返回首页
    const goBack = () => {
      uni.navigateTo({
        url: '/pages/home/index',
      });
    };

    return {
      workflowStreamingMessage,
      workflowIsResponsing,
      handleWorkflow,
      handleWorkflowAbort,
      fileId,
      imagePath,
      isUploading,
      chooseImage,
      goBack,
    };
  },
};
</script>

<style>
.index {
  padding: 20px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.title {
  font-size: 18px;
  font-weight: bold;
}

.back-button {
  padding: 5px 10px;
  font-size: 14px;
}

.upload-section {
  margin: 20px 0;
  display: flex;
  flex-direction: column;
  padding: 15px;
  background-color: #f5f5f5;
  border-radius: 8px;
}

.preview-image {
  width: 200px;
  height: 200px;
  margin-top: 10px;
}
</style>
