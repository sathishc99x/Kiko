import { GoogleGenAI } from '@google/genai';
import type { Category, Product, StoreProfile } from '../src/shared/types.ts';

let client: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('AI assistant is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.');
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return client;
}

export interface AssistantResponse {
  reply: string;
  suggestedProductIds: string[];
  suggestedBundleName?: string;
}

export interface VisualSearchResponse {
  detectedItem: string;
  query: string;
  confidence: 'high' | 'medium' | 'low';
  matchedProductIds: string[];
}

function summarizeCatalog(products: Product[], categories: Category[], stores: StoreProfile[]) {
  const catById = new Map(categories.map((c) => [c.id, c.name]));
  const storeById = new Map(stores.map((s) => [s.id, s.name]));
  return products
    .filter((p) => p.inStock)
    .map((p) => ({
      id: p.id,
      name: p.name,
      category: catById.get(p.categoryId) || p.categoryId,
      store: storeById.get(p.storeId) || p.storeId,
      priceInr: p.price,
      mrpInr: p.mrp,
      unit: p.unitLabel,
      isVeg: p.isVeg,
      tags: p.tags.join(', '),
    }));
}

export async function runShoppingAssistant(params: {
  message: string;
  lang: 'en' | 'ta';
  history?: { role: 'user' | 'assistant'; text: string }[];
  products: Product[];
  categories: Category[];
  stores: StoreProfile[];
}): Promise<AssistantResponse> {
  const ai = getGeminiClient();
  const catalog = summarizeCatalog(params.products, params.categories, params.stores);
  const validIds = new Set(catalog.map((p) => p.id));

  const recentHistory = (params.history || [])
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Customer' : 'KIKO AI'}: ${h.text.slice(0, 300)}`)
    .join('\n');

  const prompt = [
    `Catalog (JSON): ${JSON.stringify(catalog)}`,
    recentHistory ? `Recent conversation:\n${recentHistory}` : '',
    `Customer message: ${params.message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    store: false,
    system_instruction:
      params.lang === 'ta'
        ? 'You are KIKO AI, a warm, concise shopping assistant for a Chennai multi-category delivery app. Reply naturally in clear Tamil (using ₹ for prices) in 2–4 short sentences. Recommend only product IDs present in the provided Catalog JSON. Never invent prices, discounts, stock, or order statuses.'
        : 'You are KIKO AI, a warm, concise shopping assistant for a Chennai multi-category delivery app. Reply naturally in English (using ₹ for prices) in 2–4 short sentences. Recommend only product IDs present in the provided Catalog JSON. Never invent prices, discounts, stock, or order statuses.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string', description: 'Helpful concise reply for the customer.' },
          suggestedProductIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 4 matching product IDs from the provided catalog.',
          },
          suggestedBundleName: {
            type: 'string',
            description: 'Optional short 2-4 word bundle name if recommending a group of items.',
          },
        },
        required: ['reply', 'suggestedProductIds'],
      },
    },
  });

  const rawText = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawText) as Partial<AssistantResponse>;
  const safeIds = Array.isArray(parsed.suggestedProductIds)
    ? parsed.suggestedProductIds.filter((id): id is string => typeof id === 'string' && validIds.has(id)).slice(0, 4)
    : [];

  return {
    reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : 'Here are a few picks from KIKO that match your request.',
    suggestedProductIds: safeIds,
    suggestedBundleName: typeof parsed.suggestedBundleName === 'string' ? parsed.suggestedBundleName.slice(0, 40) : undefined,
  };
}

export async function runVisualProductSearch(params: {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  products: Product[];
  categories: Category[];
  stores: StoreProfile[];
}): Promise<VisualSearchResponse> {
  const ai = getGeminiClient();
  const catalog = summarizeCatalog(params.products, params.categories, params.stores);
  const validIds = new Set(catalog.map((p) => p.id));

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You are KIKO Visual Search. Identify the product or item shown in the image and match it against the provided Catalog JSON. Only return product IDs that actually exist in the catalog. Pick the closest matches by category, appearance, or use-case (up to 6).',
    generation_config: { thinking_level: 'low' },
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.imageBase64,
      },
      {
        type: 'text',
        text: `Identify the item in this photo and return the best matching products from this catalog: ${JSON.stringify(catalog)}`,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          detectedItem: { type: 'string', description: 'Short plain-English name of what appears in the image.' },
          query: { type: 'string', description: 'Best 1-3 word search term for KIKO.' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          matchedProductIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 6 closest product IDs from the provided catalog.',
          },
        },
        required: ['detectedItem', 'query', 'confidence', 'matchedProductIds'],
      },
    },
  });

  const rawText = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawText) as Partial<VisualSearchResponse>;
  const safeIds = Array.isArray(parsed.matchedProductIds)
    ? parsed.matchedProductIds.filter((id): id is string => typeof id === 'string' && validIds.has(id)).slice(0, 6)
    : [];

  return {
    detectedItem: typeof parsed.detectedItem === 'string' ? parsed.detectedItem.slice(0, 60) : 'Product photo',
    query: typeof parsed.query === 'string' ? parsed.query.slice(0, 40) : '',
    confidence: parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low' ? parsed.confidence : 'medium',
    matchedProductIds: safeIds,
  };
}
