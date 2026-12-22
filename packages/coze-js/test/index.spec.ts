import { CozeAPI } from '../src/index';

describe('CozeAPI', () => {
  it('exposes only workflows and datasets resources', () => {
    const client = new CozeAPI({ token: 'ncz_test_token' });
    expect(client.workflows).toBeDefined();
    expect(client.workflows.runs).toBeDefined();
    expect(client.workflows.chat).toBeDefined();
    expect(client.datasets).toBeDefined();
    expect((client as unknown as Record<string, unknown>).conversations).toBeUndefined();
    expect((client as unknown as Record<string, unknown>).files).toBeUndefined();
  });
});
