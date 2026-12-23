/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/consistent-type-imports */
import os from 'os';

import pkg from '../package.json';
import {
  SDK_VERSION,
  getUserAgent,
  getNodeClientUserAgent,
  getBrowserClientUserAgent,
} from '../src/version';

// Mock process before all tests
const originalProcess = process;

vi.mock('os', () => ({
  default: {
    release: vi.fn(),
  },
}));

// Use actual implementation for version.ts but mock specific functions
vi.mock('../src/version', async () => {
  const mod =
    await vi.importActual<typeof import('../src/version')>('../src/version');
  return {
    ...mod,
    getUserAgent: vi.fn().mockImplementation(mod.getUserAgent),
    getNodeClientUserAgent: vi
      .fn()
      .mockImplementation(mod.getNodeClientUserAgent),
    getBrowserClientUserAgent: vi
      .fn()
      .mockImplementation(mod.getBrowserClientUserAgent),
  };
});

describe('Version utilities', () => {
  beforeEach(() => {
    // Create a clean mock of process for each test
    const mockProcess = {
      version: 'v16.14.0',
      platform: 'linux',
      env: {},
    };

    (global as any).process = Object.assign({}, originalProcess, mockProcess);
    vi.mocked(os.release).mockReturnValue('5.4.0-1234-generic');
  });

  afterEach(() => {
    // Restore original process after each test
    (global as any).process = originalProcess;
    vi.clearAllMocks();
  });

  it('should stay in sync with package.json', () => {
    expect(SDK_VERSION).toBe(pkg.version);
  });

  describe('getUserAgent', () => {
    it('should return correct user agent string for Linux', () => {
      const userAgent = getUserAgent();
      expect(userAgent).toBe(
        `newcoze-js/${SDK_VERSION} node/16.14.0 linux/5.4.0-1234-generic`,
      );
    });

    it('should return correct user agent string for macOS', () => {
      // @ts-expect-error
      process.platform = 'darwin';
      vi.mocked(os.release).mockReturnValue('20.0.0');

      const userAgent = getUserAgent();
      expect(userAgent).toBe(
        `newcoze-js/${SDK_VERSION} node/16.14.0 macos/10.11.0`,
      );
    });

    it('should return correct user agent string for Windows', () => {
      // @ts-expect-error
      process.platform = 'win32';
      vi.mocked(os.release).mockReturnValue('10.0.19042');

      const userAgent = getUserAgent();
      expect(userAgent).toBe(
        `newcoze-js/${SDK_VERSION} node/16.14.0 windows/10.0.19042`,
      );
    });
  });

  describe('getNodeClientUserAgent', () => {
    it('should return correct JSON string for Linux', () => {
      const userAgent = getNodeClientUserAgent();
      const parsed = JSON.parse(userAgent);

      expect(parsed).toEqual({
        version: SDK_VERSION,
        lang: 'node',
        lang_version: '16.14.0',
        os_name: 'linux',
        os_version: '5.4.0-1234-generic',
      });
    });
  });

  describe('getBrowserClientUserAgent', () => {
    const mockNavigator = {
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };

    beforeEach(() => {
      vi.stubGlobal('navigator', mockNavigator);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('should return correct JSON string for Chrome on macOS', () => {
      const userAgent = getBrowserClientUserAgent();
      const parsed = JSON.parse(userAgent);

      expect(parsed).toEqual({
        version: SDK_VERSION,
        browser: 'chrome',
        browser_version: '120.0.0.0',
        os_name: 'macos',
        os_version: '10.15.7',
      });
    });

    it('should return correct JSON string for Firefox', () => {
      // @ts-expect-error
      global.navigator.userAgent =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0';

      const userAgent = getBrowserClientUserAgent();
      const parsed = JSON.parse(userAgent);

      expect(parsed).toEqual({
        version: SDK_VERSION,
        browser: 'firefox',
        browser_version: '120.0',
        os_name: 'windows',
        os_version: '10.0',
      });
    });

    it('should return correct JSON string for Safari', () => {
      // @ts-expect-error
      global.navigator.userAgent =
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.1 Safari/605.1.15';

      const userAgent = getBrowserClientUserAgent();
      const parsed = JSON.parse(userAgent);

      expect(parsed).toEqual({
        version: SDK_VERSION,
        browser: 'safari',
        browser_version: '16.1',
        os_name: 'macos',
        os_version: '10.15.7',
      });
    });

    it('should handle unknown browser and OS', () => {
      // @ts-expect-error
      global.navigator.userAgent = 'Unknown Browser';

      const userAgent = getBrowserClientUserAgent();
      const parsed = JSON.parse(userAgent);

      expect(parsed).toEqual({
        version: SDK_VERSION,
        browser: 'unknown',
        browser_version: 'unknown',
        os_name: 'unknown',
        os_version: 'unknown',
      });
    });
  });
});
