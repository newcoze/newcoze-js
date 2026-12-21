import { client, sleep, workflowId } from './client';

// eslint-disable-next-line @typescript-eslint/naming-convention
async function workflow_variables() {
  await client.variables.update({
    workflow_id: workflowId,
    data: [{ keyword: 'input', value: 'Hello2' }],
  });

  await sleep(1000);

  const result = await client.variables.retrieve({
    workflow_id: workflowId,
    keywords: [],
  });
  console.log('result', result);
}

workflow_variables().catch(console.error);
