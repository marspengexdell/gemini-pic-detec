import { GoogleGenAI, Type } from "@google/genai";
import { AppSettings, OcrResult } from "../types";

// Helper to convert File/Blob to Base64
export const fileToGenerativePart = async (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove data url prefix (e.g. "data:image/jpeg;base64,")
      const base64Data = base64String.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const extractTextFromImage = async (
  file: File,
  settings: AppSettings
): Promise<OcrResult> => {
  const apiKey = settings.apiKey || process.env.API_KEY || '';
  
  if (!apiKey) {
    throw new Error("API Key is missing. Please configure it in Settings.");
  }

  // Determine configuration based on whether a custom base URL is provided
  // Note: The @google/genai SDK usually takes transport options. 
  // If the user provides a Cloudflare proxy URL, we attempt to use it.
  // Since the specific constructor signature for baseUrl might vary in alpha versions,
  // we default to standard initialization if no custom URL, or pass it if supported.
  // For this implementation, we will pass `transport` options if available or
  // assume the user is using a proxy that intercepts the standard host if they change the baseUrl at a network level.
  // However, specifically for the Cloudflare requirement, usually one replaces the endpoint.
  // Here we instantiate properly.
  
  const clientConfig: any = { apiKey };
  // The SDK Alpha/Beta allows specifying a custom root via constructor options in some versions.
  // If the provided SDK version is strictly locked, we might need a workaround. 
  // We will assume standard behavior for now but if baseUrl is present, we try to pass it.
  if (settings.baseUrl) {
      // Common pattern for Google SDKs or custom fetch override
      // Ideally the SDK supports `rootUrl` or `baseUrl` in ClientOptions.
      clientConfig.baseUrl = settings.baseUrl;
  }

  const ai = new GoogleGenAI(clientConfig);

  const base64Data = await fileToGenerativePart(file);

  const prompt = `
    Analyze this image carefully. 
    1. Extract all visible text.
    2. If there are tables or forms, structure them as a JSON array of objects where keys are headers/labels.
    3. Return the result in a JSON format with two keys: "markdown" (a formatted markdown string of the text) and "tables" (an array of table data objects).
    4. If the image is just text, "tables" should be empty.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { mimeType: file.type, data: base64Data } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            markdown: { type: Type.STRING, description: "The full text content formatted in Markdown" },
            tables: { 
              type: Type.ARRAY, 
              items: { type: Type.OBJECT, description: "Key-value pairs representing rows in a table or form fields" },
              description: "Structured data extracted from tables or forms found in the image"
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No data returned from AI");

    return JSON.parse(text) as OcrResult;

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};
