import { useState, useRef } from 'react';

import { useLoad } from '@tarojs/taro';
import { View, Text, Button } from '@tarojs/components';
import { CozeAPI, AbortController } from '@coze/taro-api';
import { WorkflowEventType } from '@coze/api';
import './index.css';

export default function Index() {
  const [streamingMessage, setStreamingMessage] = useState('');
  const clientRef = useRef<CozeAPI | null>(null);
  const [isResponsing, setIsResponsing] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controllerRef = useRef<any>();

  useLoad(() => {
    clientRef.current = new CozeAPI({
      baseURL: process.env.TARO_APP_COZE_BASE_URL,
      token: process.env.TARO_APP_COZE_PAT ?? '',
      allowPersonalAccessTokenInBrowser: true, // only for test
    });
  });

  const handleWorkflow = async () => {
    if (clientRef.current) {
      setStreamingMessage('');
      try {
        controllerRef.current = new AbortController();

        setIsResponsing(true);
        const res = await clientRef.current.workflows.runs.stream(
          {
            workflow_id: process.env.TARO_APP_COZE_WORKFLOW_ID ?? '',
            // 工作流参数，需要根据实际工作流所定义的参数填写，否则会报错
            parameters: {
              norco: 'JavaScript',
            },
          },
          {
            signal: controllerRef.current?.signal,
          },
        );

        for await (const event of res) {
          if (event.event === WorkflowEventType.MESSAGE) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            setStreamingMessage(msg => msg + (event as any).data?.content);
          }
        }

        setIsResponsing(false);
      } catch (e) {
        console.log('failed: ', e);
      }
    }
  };

  return (
    <View className="index">
      <Button onClick={handleWorkflow}>workflow</Button>
      <Button
        disabled={!isResponsing}
        style={{ color: 'black', marginTop: 10 }}
        onClick={() => {
          controllerRef.current?.abort();
          setIsResponsing(false);
        }}
      >
        abort
      </Button>
      <Text>{streamingMessage}</Text>
    </View>
  );
}
