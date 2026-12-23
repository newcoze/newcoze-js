import { NewcozeAPI } from '../../src/index';

describe('Datasets', () => {
  const client = new NewcozeAPI({
    token: 'ncz_test_token',
    baseURL: 'https://api.newcoze.test',
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists datasets via GET /v1/datasets without space_id', async () => {
    const getSpy = vi.spyOn(client, 'get').mockResolvedValue({
      data: {
        total_count: 1,
        dataset_list: [
          { dataset_id: 'ds-1', name: 'FAQ', format_type: 0, status: 1 },
        ],
      },
    });
    const res = await client.datasets.list({ name: 'FAQ', format_type: 0 });
    expect(getSpy).toHaveBeenCalledWith(
      '/v1/datasets',
      { name: 'FAQ', format_type: 0 },
      false,
      undefined,
    );
    expect(res.total_count).toBe(1);
    expect(res.dataset_list[0].dataset_id).toBe('ds-1');
  });

  it('retrieves dataset chunks via POST /v1/datasets/retrieve', async () => {
    const postSpy = vi.spyOn(client, 'post').mockResolvedValue({
      data: {
        chunks: [
          {
            slice_id: 's-1',
            document_id: 'd-1',
            document_name: 'guide.md',
            dataset_id: 'ds-1',
            content: 'hello',
            score: 0.9,
            extra: {},
          },
        ],
      },
    });
    const res = await client.datasets.retrieve({
      dataset_ids: ['ds-1'],
      query: 'how to start',
      search_type: 'hybrid',
      top_k: 5,
    });
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/datasets/retrieve',
      { dataset_ids: ['ds-1'], query: 'how to start', search_type: 'hybrid', top_k: 5 },
      false,
      undefined,
    );
    expect(res.chunks).toHaveLength(1);
  });
});
