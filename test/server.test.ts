import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createAppStoreServer,
  type AppStoreScraper,
  type AppStoreServerOptions,
} from '../src/server.js';

const appFixture: Awaited<ReturnType<AppStoreScraper['app']>> = {
  id: 361309726,
  appId: 'com.apple.Pages',
  title: 'Pages',
  url: 'https://apps.apple.com/app/id361309726',
  description: 'Create documents.',
  icon: 'https://example.com/icon.png',
  genres: ['Productivity'],
  genreIds: ['6007'],
  primaryGenre: 'Productivity',
  primaryGenreId: '6007',
  contentRating: '4+',
  languages: ['EN'],
  size: '1000',
  requiredOsVersion: '18.0',
  released: '2010-04-01T00:00:00Z',
  updated: '2026-08-01T00:00:00Z',
  releaseNotes: 'Bug fixes.',
  version: '15.0',
  price: 0,
  currency: 'EUR',
  free: true,
  developerId: 284417353,
  developer: 'Apple',
  developerUrl: 'https://apps.apple.com/developer/id284417353',
  score: 4.5,
  reviews: 100,
  currentVersionScore: 4.6,
  currentVersionReviews: 10,
  screenshots: [],
  ipadScreenshots: [],
  appletvScreenshots: [],
  supportedDevices: [],
};

describe('App Store MCP server', () => {
  const clients: Client[] = [];

  afterEach(async () => {
    await Promise.all(clients.map((client) => client.close()));
    clients.length = 0;
  });

  async function connect(options?: AppStoreServerOptions): Promise<Client> {
    const server = createAppStoreServer(options);
    const client = new Client({ name: 'test-client', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    clients.push(client);

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    return client;
  }

  it('advertises every supported App Store operation', async () => {
    const client = await connect();

    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual([
      'app_store_app',
      'app_store_search',
      'app_store_list',
      'app_store_developer',
      'app_store_reviews',
      'app_store_ratings',
      'app_store_similar',
      'app_store_suggest',
      'app_store_privacy',
      'app_store_version_history',
      'app_store_in_app_purchases',
    ]);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint === true)).toBe(true);
  });

  it('normalizes the country and returns structured search results', async () => {
    const search = vi.fn<AppStoreScraper['search']>().mockResolvedValue([123456789]);
    const client = await connect({ scraper: { search } });

    const response = await client.callTool({
      name: 'app_store_search',
      arguments: { term: 'weather', country: 'FI', idsOnly: true },
    });

    expect(search).toHaveBeenCalledWith({ term: 'weather', country: 'fi', idsOnly: true });
    expect(response.structuredContent).toEqual({ results: [123456789] });
    expect(response.isError).not.toBe(true);
  });

  it('rejects app lookups without an ID before calling the scraper', async () => {
    const app = vi.fn<AppStoreScraper['app']>();
    const client = await connect({ scraper: { app } });

    const response = await client.callTool({ name: 'app_store_app', arguments: {} });

    expect(response.isError).toBe(true);
    expect(app).not.toHaveBeenCalled();
  });

  it('returns scraper failures as MCP tool errors', async () => {
    const ratings = vi
      .fn<AppStoreScraper['ratings']>()
      .mockRejectedValue(new Error('Apple returned HTTP 429'));
    const client = await connect({ scraper: { ratings } });

    const response = await client.callTool({
      name: 'app_store_ratings',
      arguments: { id: 553834731 },
    });

    expect(response.isError).toBe(true);
    expect(response.content).toEqual([
      { type: 'text', text: 'App Store request failed: Apple returned HTTP 429' },
    ]);
  });

  it('returns lightweight chart entries when full detail is disabled', async () => {
    const lightweightApp = {
      id: 361309726,
      appId: 'com.apple.Pages',
      title: 'Pages',
      icon: 'https://example.com/icon.png',
      url: 'https://apps.apple.com/app/id361309726',
      price: 0,
      currency: 'USD',
      free: true,
      developer: 'Apple',
      developerUrl: 'https://apps.apple.com/developer/id284417353',
      developerId: 284417353,
      genre: 'Productivity',
      genreId: '6007',
      released: '2010-04-01T00:00:00Z',
    };
    const list = vi.fn().mockResolvedValue([lightweightApp]);
    const client = await connect({
      scraper: { list },
    });

    const response = await client.callTool({
      name: 'app_store_list',
      arguments: { num: 5, fullDetail: false },
    });

    expect(list).toHaveBeenCalledWith({ num: 5, fullDetail: false });
    expect(response.structuredContent).toEqual({ apps: [lightweightApp] });
    expect(response.isError).not.toBe(true);
  });

  it('wires every remaining scraper operation to structured MCP output', async () => {
    const review = {
      id: 'review-1',
      userName: 'Reviewer',
      userUrl: 'https://example.com/reviewer',
      version: '15.0',
      score: 5,
      title: 'Useful',
      text: 'Works well.',
      updated: '2026-08-01T00:00:00Z',
      voteSum: 1,
      voteCount: 1,
    };
    const scraper: Partial<AppStoreScraper> = {
      app: vi.fn<AppStoreScraper['app']>().mockResolvedValue(appFixture),
      list: vi.fn().mockResolvedValue([appFixture, appFixture]),
      developer: vi.fn<AppStoreScraper['developer']>().mockResolvedValue([appFixture]),
      reviews: vi.fn<AppStoreScraper['reviews']>().mockResolvedValue([review]),
      ratings: vi.fn<AppStoreScraper['ratings']>().mockResolvedValue({
        ratings: 5,
        histogram: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 4 },
      }),
      similar: vi.fn<AppStoreScraper['similar']>().mockResolvedValue([appFixture]),
      suggest: vi.fn<AppStoreScraper['suggest']>().mockResolvedValue([{ term: 'pages' }]),
      privacy: vi.fn<AppStoreScraper['privacy']>().mockResolvedValue({
        privacyPolicyUrl: 'https://apple.com/privacy',
        privacyTypes: [],
      }),
      versionHistory: vi.fn<AppStoreScraper['versionHistory']>().mockResolvedValue([
        {
          versionDisplay: '15.0',
          releaseDate: '2026-08-01',
          releaseNotes: 'Bug fixes.',
        },
      ]),
      inAppPurchases: vi
        .fn<AppStoreScraper['inAppPurchases']>()
        .mockResolvedValue([{ title: 'Monthly subscription', price: '$4.99' }]),
    };
    const client = await connect({ scraper });
    const calls = [
      ['app_store_app', { id: appFixture.id }, { app: appFixture }],
      ['app_store_list', { num: 1 }, { apps: [appFixture] }],
      ['app_store_developer', { devId: appFixture.developerId }, { apps: [appFixture] }],
      ['app_store_reviews', { id: appFixture.id }, { reviews: [review] }],
      [
        'app_store_ratings',
        { id: appFixture.id },
        { ratings: 5, histogram: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 4 } },
      ],
      ['app_store_similar', { id: appFixture.id }, { apps: [appFixture] }],
      ['app_store_suggest', { term: 'pag' }, { suggestions: [{ term: 'pages' }] }],
      [
        'app_store_privacy',
        { id: appFixture.id },
        { privacy: { privacyPolicyUrl: 'https://apple.com/privacy', privacyTypes: [] } },
      ],
      [
        'app_store_version_history',
        { id: appFixture.id },
        {
          versions: [
            {
              versionDisplay: '15.0',
              releaseDate: '2026-08-01',
              releaseNotes: 'Bug fixes.',
            },
          ],
        },
      ],
      [
        'app_store_in_app_purchases',
        { id: appFixture.id },
        { purchases: [{ title: 'Monthly subscription', price: '$4.99' }] },
      ],
    ] as const;

    for (const [name, args, expected] of calls) {
      const response = await client.callTool({ name, arguments: args });
      expect(response.isError, name).not.toBe(true);
      expect(response.structuredContent, name).toEqual(expected);
    }

    expect(scraper.list).toHaveBeenCalledWith({ num: 2 });
  });
});
