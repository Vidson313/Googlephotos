import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface MediaAnalysisResult {
  title: string;
  description: string;
  category:
    | 'people'
    | 'travel'
    | 'food'
    | 'architecture'
    | 'nature'
    | 'documents'
    | 'screenshots'
    | 'night';
  tags: string[];
  suggestedLocation: string;
  peopleCount: number;
  hasFaces: boolean;
}

export interface ParsedSearchFilters {
  keywords: string[];
  category?:
    | 'people'
    | 'travel'
    | 'food'
    | 'architecture'
    | 'nature'
    | 'documents'
    | 'screenshots'
    | 'night';
  mediaType?: 'photo' | 'video';
  locationHint?: string;
  personHint?: string;
  year?: number;
  season?: 'spring' | 'summer' | 'autumn' | 'winter';
  explanation: string;
}

export async function analyzeMediaWithGemini(
  base64Data: string,
  mimeType: string,
  fileName: string,
): Promise<MediaAnalysisResult> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'شما یک تحلیلگر هوشمند گالری عکس و ویدئو هستید. تصویر را دقیق بررسی کنید و خروجی JSON به زبان فارسی طبیعی و کوتاه برگردانید. فقط از دسته‌بندی‌های مجاز استفاده کنید.',
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: base64Data,
      },
      {
        type: 'text',
        text: `نام فایل: ${fileName}. این تصویر را تحلیل کرده و عنوان، توضیح یک‌خطی، دسته‌بندی هوشمند، برچسب‌ها، مکان احتمالی (اگر مشخص است، وگرنه خالی بگذار) و تعداد چهره‌های انسان قابل مشاهده را استخراج کن.`,
      },
    ],
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'عنوان کوتاه و فارسی برای تصویر' },
          description: { type: 'string', description: 'توضیح کوتاه یک‌جمله‌ای فارسی' },
          category: {
            type: 'string',
            enum: [
              'people',
              'travel',
              'food',
              'architecture',
              'nature',
              'documents',
              'screenshots',
              'night',
            ],
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: '۳ تا ۶ برچسب فارسی مرتبط',
          },
          suggestedLocation: {
            type: 'string',
            description: 'نام شهر یا نوع مکان فارسی اگر قابل تشخیص است، در غیر این صورت رشته خالی',
          },
          peopleCount: { type: 'integer', description: 'تعداد چهره‌های انسان در تصویر' },
          hasFaces: { type: 'boolean', description: 'آیا چهره انسانی در تصویر دیده می‌شود' },
        },
        required: [
          'title',
          'description',
          'category',
          'tags',
          'suggestedLocation',
          'peopleCount',
          'hasFaces',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('پاسخی از سرویس تحلیل هوشمند دریافت نشد');
  }
  return JSON.parse(text) as MediaAnalysisResult;
}

export async function parseSearchQueryWithGemini(
  query: string,
  availablePeople: string[],
  availableLocations: string[],
): Promise<ParsedSearchFilters> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'شما مبدل جستجوی فارسی به فیلترهای ساختاریافته گالری هستید. بر اساس لیست افراد و مکان‌های موجود، نزدیک‌ترین تطابق را استخراج کنید. سال‌های شمسی را به میلادی متناظر تبدیل کنید (مثلا ۱۴۰۳ -> 2024، ۱۴۰۴ -> 2025، ۱۴۰۵ -> 2026).',
    input: `جستجوی کاربر: "${query}"\nافراد موجود در گالری: ${availablePeople.join('، ')}\nمکان‌های موجود در گالری: ${availableLocations.join('، ')}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          keywords: {
            type: 'array',
            items: { type: 'string' },
            description: 'کلیدواژه‌های اصلی جستجو',
          },
          category: {
            type: 'string',
            enum: [
              'people',
              'travel',
              'food',
              'architecture',
              'nature',
              'documents',
              'screenshots',
              'night',
            ],
          },
          mediaType: {
            type: 'string',
            enum: ['photo', 'video'],
          },
          locationHint: { type: 'string' },
          personHint: { type: 'string' },
          year: { type: 'integer' },
          season: {
            type: 'string',
            enum: ['spring', 'summer', 'autumn', 'winter'],
          },
          explanation: {
            type: 'string',
            description: 'توضیح کوتاه فارسی درباره فیلترهای شناسایی‌شده',
          },
        },
        required: ['keywords', 'explanation'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('تحلیل جستجوی هوشمند با خطا مواجه شد');
  }
  return JSON.parse(text) as ParsedSearchFilters;
}
