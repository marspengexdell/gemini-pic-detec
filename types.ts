export interface AppSettings {
  apiKey: string;
  baseUrl: string;
}

export interface ExtractedData {
  fullText: string;
  structuredData?: Array<Record<string, string | number>>;
}

export interface OcrResult {
  markdown: string;
  tables: Array<Record<string, any>>; // JSON representation of tables found
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  imageData: string; // Base64 Data URL
  result: OcrResult;
  fileName: string;
}

export interface BatchItem {
  id: string;
  file?: File; // Optional because history items might not have a File object
  fileName: string;
  previewUrl: string;
  status: ProcessingStatus;
  result?: OcrResult;
  error?: string;
  timestamp: number;
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
  LOCAL_FALLBACK = 'LOCAL_FALLBACK'
}