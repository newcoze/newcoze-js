import { NewcozeAPI } from '../../src/index';

describe('Datasets', () => {
  const client = new NewcozeAPI({
    token: 'ncz_test_token',
    baseURL: 'https://api.newcoze.test',
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists datasets via GET /v1/datasets without format_type', async () => {
    const getSpy = vi.spyOn(client, 'get').mockResolvedValue({
      data: {
        total_count: 1,
        dataset_list: [
          {
            dataset_id: '1000001',
            name: 'FAQ',
            description: '',
            icon_uri: '',
            latest_version: 'v1.0.2',
            latest_release_id: '8001',
            doc_count: 3,
            slice_count: 42,
          },
        ],
      },
    });
    const res = await client.datasets.list({ name: 'FAQ' });
    expect(getSpy).toHaveBeenCalledWith(
      '/v1/datasets',
      { name: 'FAQ' },
      false,
      undefined,
    );
    expect(res.total_count).toBe(1);
    expect(res.dataset_list[0].dataset_id).toBe('1000001');
    expect(res.dataset_list[0].latest_version).toBe('v1.0.2');
    expect(res.dataset_list[0]).not.toHaveProperty('format_type');
  });

  it('retrieves dataset chunks via POST /v1/datasets/retrieve with datasets refs', async () => {
    const postSpy = vi.spyOn(client, 'post').mockResolvedValue({
      data: {
        chunks: [
          {
            slice_id: 's-1',
            document_id: 'd-1',
            document_name: 'guide.md',
            dataset_id: '1000001',
            content: 'hello',
            context_content: 'hello world',
            score: 0.9,
            version: 'v1.0.0',
            release_id: '8001',
            manifest_hash: 'mh-1',
            extra: {},
          },
        ],
        resolved: [
          {
            dataset_id: '1000001',
            version: 'v1.0.0',
            release_id: '8001',
            manifest_hash: 'mh-1',
          },
        ],
      },
    });
    const params = {
      datasets: [{ dataset_id: '1000001', version: 'v1.0.0' }],
      query: 'how to start',
      search_type: 'hybrid' as const,
    };
    const res = await client.datasets.retrieve(params);
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/datasets/retrieve',
      params,
      false,
      undefined,
    );
    const sentBody = postSpy.mock.calls[0][1] as Record<string, unknown>;
    expect(sentBody.datasets).toEqual([
      { dataset_id: '1000001', version: 'v1.0.0' },
    ]);
    expect(sentBody).not.toHaveProperty('dataset_ids');
    expect(res.chunks).toHaveLength(1);
    expect(res.chunks[0].context_content).toBe('hello world');
    expect(res.resolved[0].version).toBe('v1.0.0');
  });

  it('lists active versions via GET /v1/datasets/:id/versions', async () => {
    const getSpy = vi.spyOn(client, 'get').mockResolvedValue({
      data: {
        total_count: 1,
        versions: [
          {
            dataset_id: '1000001',
            version: 'v1.0.0',
            release_id: '8001',
            doc_count: 1,
            slice_count: 5,
            manifest_hash: 'mh-abc',
            published_at: 1766400000000,
          },
        ],
      },
    });
    const res = await client.datasets.listVersions('1000001', {
      page_num: 1,
      page_size: 20,
    });
    expect(getSpy).toHaveBeenCalledWith(
      '/v1/datasets/1000001/versions',
      { page_num: 1, page_size: 20 },
      false,
      undefined,
    );
    expect(res.versions[0].manifest_hash).toBe('mh-abc');
    expect(res.versions[0].published_at).toBe(1766400000000);
  });

  it('rejects invalid local inputs before HTTP', async () => {
    const postSpy = vi.spyOn(client, 'post');
    const getSpy = vi.spyOn(client, 'get');
    await expect(
      client.datasets.retrieve({ datasets: [], query: 'q' }),
    ).rejects.toThrow(/non-empty datasets/);
    await expect(
      client.datasets.retrieve({
        datasets: [{ dataset_id: '1000001', version: 'draft' }],
        query: 'q',
      }),
    ).rejects.toThrow(/draft/);
    await expect(client.datasets.listVersions('abc/123')).rejects.toThrow(
      /numeric string/,
    );
    expect(postSpy).not.toHaveBeenCalled();
    expect(getSpy).not.toHaveBeenCalled();
  });
});
