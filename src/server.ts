import { McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import { createRequire } from 'node:module';
import {
  app,
  category,
  collection,
  developer,
  inAppPurchases,
  list,
  markets,
  privacy,
  ratings,
  reviews,
  search,
  similar,
  sort,
  suggest,
  versionHistory,
  type Category,
  type Collection,
  type Sort,
} from '@perttu/app-store-scraper';
import * as z from 'zod/v4';

const packageJson = createRequire(import.meta.url)('../package.json') as { version: string };

export const SERVER_VERSION = packageJson.version;

export interface AppStoreScraper {
  app: typeof app;
  search: typeof search;
  list: typeof list;
  developer: typeof developer;
  inAppPurchases: typeof inAppPurchases;
  reviews: typeof reviews;
  ratings: typeof ratings;
  similar: typeof similar;
  suggest: typeof suggest;
  privacy: typeof privacy;
  versionHistory: typeof versionHistory;
}

export interface AppStoreServerOptions {
  scraper?: Partial<AppStoreScraper>;
}

const defaultScraper: AppStoreScraper = {
  app,
  search,
  list,
  developer,
  inAppPurchases,
  reviews,
  ratings,
  similar,
  suggest,
  privacy,
  versionHistory,
};

const countryValues = Object.keys(markets).flatMap((code) => [code, code.toUpperCase()]) as [
  string,
  ...string[],
];
const categoryValues = Object.values(category) as [Category, ...Category[]];
const collectionValues = Object.values(collection) as [Collection, ...Collection[]];
const sortValues = Object.values(sort) as [Sort, ...Sort[]];

const country = z.enum(countryValues).optional().describe('App Store country; defaults to US');

const language = z
  .string()
  .trim()
  .min(2)
  .max(12)
  .optional()
  .describe('Response locale, such as en-us');

const id = z.number().int().positive().describe('Numeric App Store track ID');
const appId = z.string().trim().min(1).describe('Bundle identifier, such as com.apple.Pages');

const localeFields = { country, lang: language };
const lookupSchema = z
  .object({ id: id.optional(), appId: appId.optional(), ...localeFields })
  .refine(({ id, appId }) => id !== undefined || appId !== undefined, {
    message: 'Provide either id or appId',
  });

const categorySchema = z.union(
  categoryValues.map((value) => z.literal(value)) as [
    z.ZodLiteral<Category>,
    z.ZodLiteral<Category>,
    ...z.ZodLiteral<Category>[],
  ],
);

const histogramSchema = z.object({
  1: z.number(),
  2: z.number(),
  3: z.number(),
  4: z.number(),
  5: z.number(),
});

const appSchema = z.object({
  id: z.number(),
  appId: z.string(),
  title: z.string(),
  url: z.string(),
  description: z.string(),
  icon: z.string(),
  genres: z.array(z.string()),
  genreIds: z.array(z.string()),
  primaryGenre: z.string(),
  primaryGenreId: z.string(),
  contentRating: z.string(),
  languages: z.array(z.string()),
  size: z.string(),
  requiredOsVersion: z.string(),
  released: z.string(),
  updated: z.string(),
  releaseNotes: z.string(),
  version: z.string(),
  price: z.number(),
  currency: z.string(),
  free: z.boolean(),
  developerId: z.number(),
  developer: z.string(),
  developerUrl: z.string(),
  developerWebsite: z.string().optional(),
  score: z.number(),
  reviews: z.number(),
  currentVersionScore: z.number(),
  currentVersionReviews: z.number(),
  screenshots: z.array(z.string()),
  ipadScreenshots: z.array(z.string()),
  appletvScreenshots: z.array(z.string()),
  supportedDevices: z.array(z.string()),
  histogram: histogramSchema.optional(),
});

const listAppSchema = z.object({
  id: z.number(),
  appId: z.string(),
  title: z.string(),
  icon: z.string(),
  url: z.string(),
  price: z.number(),
  currency: z.string(),
  free: z.boolean(),
  description: z.string().optional(),
  developer: z.string(),
  developerUrl: z.string(),
  developerId: z.number().optional(),
  genre: z.string(),
  genreId: z.string(),
  released: z.string(),
});

const reviewSchema = z.object({
  id: z.string(),
  userName: z.string(),
  userUrl: z.string(),
  version: z.string(),
  score: z.number(),
  title: z.string(),
  text: z.string(),
  updated: z.string(),
  voteSum: z.number(),
  voteCount: z.number(),
});

const privacySchema = z.object({
  managePrivacyChoicesUrl: z.string().optional(),
  privacyPolicyUrl: z.string().optional(),
  privacyPolicyText: z.string().optional(),
  privacyTypes: z
    .array(
      z.object({
        privacyType: z.string(),
        name: z.string(),
        description: z.string(),
        dataCategories: z.array(z.string()).optional(),
        purposes: z.array(z.string()).optional(),
      }),
    )
    .optional(),
});

const versionSchema = z.object({
  versionDisplay: z.string(),
  releaseDate: z.string(),
  releaseNotes: z.string().optional(),
});

const inAppPurchaseSchema = z.object({
  title: z.string(),
  price: z.string(),
});

const readOnlyAnnotations = {
  readOnlyHint: true,
  openWorldHint: true,
} as const;

type DefinedOptions<T> = {
  [Key in keyof T]: Exclude<T[Key], undefined>;
};

function scraperOptions<T extends Record<string, unknown>>(input: T): DefinedOptions<T> {
  const entries = Object.entries(input)
    .filter((entry): entry is [string, Exclude<unknown, undefined>] => entry[1] !== undefined)
    .map(([key, value]) => [key, key === 'country' ? String(value).toLowerCase() : value]);

  return Object.fromEntries(entries) as DefinedOptions<T>;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Unknown App Store error';
}

async function result(run: () => Promise<Record<string, unknown>>): Promise<CallToolResult> {
  try {
    const structuredContent = await run();
    return {
      content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
      structuredContent,
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `App Store request failed: ${errorMessage(error)}` }],
      isError: true,
    };
  }
}

export function createAppStoreServer(options: AppStoreServerOptions = {}): McpServer {
  const scraper = { ...defaultScraper, ...options.scraper };
  const server = new McpServer({
    name: 'app-store',
    version: SERVER_VERSION,
    title: 'Apple App Store',
    websiteUrl: 'https://github.com/plahteenlahti/app-store-mcp',
  });

  server.registerTool(
    'app_store_app',
    {
      title: 'Get App Details',
      description:
        'Get App Store metadata for one app by numeric track ID or bundle identifier. Can include the rating histogram.',
      inputSchema: lookupSchema.extend({
        ratings: z.boolean().optional().describe('Include the 1–5 star rating histogram'),
      }),
      outputSchema: z.object({ app: appSchema }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ app: await scraper.app(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_search',
    {
      title: 'Search the App Store',
      description:
        'Search the App Store by keyword, with country, locale, and pagination controls.',
      inputSchema: z.object({
        term: z.string().trim().min(1).describe('Search query'),
        ...localeFields,
        num: z.number().int().min(1).max(200).optional().describe('Results per page'),
        page: z.number().int().min(1).optional().describe('Page number'),
        idsOnly: z.boolean().optional().describe('Return only numeric App Store IDs'),
      }),
      outputSchema: z.object({ results: z.array(z.union([z.number(), appSchema])) }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ results: await scraper.search(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_list',
    {
      title: 'List App Store Charts',
      description:
        'Get a ranked App Store collection, optionally narrowed to a category. Full detail makes one additional request per app.',
      inputSchema: z.object({
        ...localeFields,
        collection: z.enum(collectionValues).optional().describe('Chart or collection to retrieve'),
        category: categorySchema.optional().describe('Numeric App Store genre ID'),
        num: z.number().int().min(1).max(200).optional().describe('Number of apps'),
        fullDetail: z.boolean().optional().describe('Fetch full metadata for every result'),
      }),
      outputSchema: z.object({ apps: z.array(z.union([appSchema, listAppSchema])) }),
      annotations: readOnlyAnnotations,
    },
    (input) =>
      result(async () => {
        // Apple's chart feed returns a single entry as an object, while the scraper expects an array.
        // Ask for two and trim the result so callers can still request exactly one app.
        const requestedNum = input.num;
        const apps = await scraper.list(
          scraperOptions({ ...input, num: requestedNum === 1 ? 2 : requestedNum }),
        );
        return { apps: requestedNum === 1 ? apps.slice(0, 1) : apps };
      }),
  );

  server.registerTool(
    'app_store_developer',
    {
      title: 'Get Developer Apps',
      description: 'Get all apps published under an App Store developer account.',
      inputSchema: z.object({
        devId: z.number().int().positive().describe('Numeric App Store developer ID'),
        ...localeFields,
      }),
      outputSchema: z.object({ apps: z.array(appSchema) }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ apps: await scraper.developer(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_reviews',
    {
      title: 'Get App Reviews',
      description: 'Get a page of recent or helpful App Store reviews for an app.',
      inputSchema: lookupSchema.extend({
        page: z.number().int().min(1).max(10).optional().describe('Review page, from 1 to 10'),
        sort: z.enum(sortValues).optional().describe('Review order'),
      }),
      outputSchema: z.object({ reviews: z.array(reviewSchema) }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ reviews: await scraper.reviews(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_ratings',
    {
      title: 'Get App Ratings',
      description: "Get an app's total rating count and its 1–5 star histogram.",
      inputSchema: z.object({ id, country }),
      outputSchema: z.object({ ratings: z.number(), histogram: histogramSchema }),
      annotations: readOnlyAnnotations,
    },
    (input) =>
      result(async () => {
        const ratingData = await scraper.ratings(scraperOptions(input));
        return { ratings: ratingData.ratings, histogram: ratingData.histogram };
      }),
  );

  server.registerTool(
    'app_store_similar',
    {
      title: 'Get Similar Apps',
      description: 'Get the apps shown as related to a given App Store app.',
      inputSchema: lookupSchema,
      outputSchema: z.object({ apps: z.array(appSchema) }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ apps: await scraper.similar(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_suggest',
    {
      title: 'Get Search Suggestions',
      description: 'Get App Store autocomplete suggestions for a partial search term.',
      inputSchema: z.object({
        term: z.string().trim().min(1).describe('Partial search term'),
        country,
      }),
      outputSchema: z.object({ suggestions: z.array(z.object({ term: z.string() })) }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ suggestions: await scraper.suggest(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_privacy',
    {
      title: 'Get App Privacy Details',
      description: 'Get privacy labels and policy information published for an App Store app.',
      inputSchema: z.object({ id, country }),
      outputSchema: z.object({ privacy: privacySchema }),
      annotations: readOnlyAnnotations,
    },
    (input) => result(async () => ({ privacy: await scraper.privacy(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_version_history',
    {
      title: 'Get App Version History',
      description: 'Get past versions, release dates, and release notes for an App Store app.',
      inputSchema: z.object({ id, country }),
      outputSchema: z.object({ versions: z.array(versionSchema) }),
      annotations: readOnlyAnnotations,
    },
    (input) =>
      result(async () => ({ versions: await scraper.versionHistory(scraperOptions(input)) })),
  );

  server.registerTool(
    'app_store_in_app_purchases',
    {
      title: 'Get In-App Purchases',
      description:
        "Get the top in-app purchases shown on an app's App Store page, with localized names and formatted prices.",
      inputSchema: z.object({ id, country }),
      outputSchema: z.object({ purchases: z.array(inAppPurchaseSchema) }),
      annotations: readOnlyAnnotations,
    },
    (input) =>
      result(async () => ({ purchases: await scraper.inAppPurchases(scraperOptions(input)) })),
  );

  return server;
}

export { category, collection, sort };
