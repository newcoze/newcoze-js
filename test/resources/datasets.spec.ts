import { NewcozeAPI } from '../../src/index';

describe('Datasets', () => {
  const client = new NewcozeAPI({
    token: 'ncz_test_token',
    baseURL: 'https://api.newcoze.test',
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists datasets via GET /v1/datasets', async () => {
    const getSpy = vi.spyOn(client, 'get').mockResolvedValue({
      data: {
        total_count: 1,
        dataset_list: [
          {
            dataset_id: '1000001',
            name: 'FAQ',
            description: '',
            icon_uri: '',
            source_type: 0,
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
  });

  it('retrieves dataset records via POST /v1/datasets/retrieval with version', async () => {
    const postSpy = vi.spyOn(client, 'post').mockResolvedValue({
      records: [
        {
          content: 'hello',
          score: 0.9,
          title: 'guide.md',
          metadata: {
            slice_id: 's-1',
            document_id: 'd-1',
            knowledge_id: '1000001',
            version: 'v1.0.0',
            release_id: '8001',
            manifest_hash: 'mh-1',
          },
        },
      ],
      knowledge_id: '1000001',
      version: 'v1.0.0',
      release_id: '8001',
      manifest_hash: 'mh-1',
    });
    const params = {
      knowledge_id: '1000001',
      version: 'v1.0.0',
      query: 'how to start',
      retrieval_setting: { top_k: 5, score_threshold: 0.5 },
      search_type: 'semantic' as const,
    };
    const res = await client.datasets.retrieve(params);
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/datasets/retrieval',
      params,
      false,
      undefined,
    );
    expect(res.records).toHaveLength(1);
    expect(res.records[0].title).toBe('guide.md');
    expect(res.version).toBe('v1.0.0');
    expect(res.release_id).toBe('8001');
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
  });

  it('rejects invalid local inputs before HTTP', async () => {
    const postSpy = vi.spyOn(client, 'post');
    const getSpy = vi.spyOn(client, 'get');
    await expect(
      client.datasets.retrieve({ knowledge_id: '', query: 'q' }),
    ).rejects.toThrow(/knowledge_id/);
    await expect(
      client.datasets.retrieve({
        knowledge_id: '1000001',
        version: 'draft',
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
