export type TranslationResult = string | null;

/** DocumentFormat.Html — forced so the editor exercises the HTML render path. Set back to 0 to revert. */
export const DEFAULT_DOCUMENT_OUTPUT_FORMAT = 5;

export interface TextTranslateUserContentParams {
  UserText: string;
  LanguageId: number;
  SourceLanguageId: number;
}

export interface TextTranslateUserContentResponse {
  text: string;
  files: null;
}

export interface  DocumentTranslateUserContentParams {
  File: File;
  TargetLanguageId: number;
  OutputLanguageId: number;
  OutputFormat: number;
  model: number;
}

/** Stages the backend reports. Null on jobs created before that shipped. */
export type JobStage =
  | "queued"
  | "translating"
  | "verifying"
  | "rebuilding"
  | "ready"
  | "failed";

export interface JobStatusResponse {
  jobId: string;
  status: string;
  progress: number;
  message: string;
  estimatedRemainingMinutes: number;
  /** Null for jobs started before the backend began reporting stages. */
  stage?: JobStage | null;
  /**
   * Sections of a long document that are back, while it is being translated in
   * page ranges. Absent for a document sent as one request: there is no honest
   * count to give.
   */
  sectionsDone?: number | null;
  sectionsTotal?: number | null;
  /** A request is waiting to be retried because the AI model is overloaded. */
  busy?: boolean;
  /** Requests answered by the backup model. Kept after the job completes. */
  backupSections?: number;
}

export interface JobResultResponseOnError {
  jobId: string;
  status: string;
  message: string;
}

export interface DocumentTranslationResponse {
  jobId: string;
  chatId: string;
  message: string;
  estimatedTimeMinutes: number;
  fileType: string;
  fileSizeKB: number;
  model: string;
}


export interface Suggestion {
  id: string;
  title: string;
  description: string;
  type: number;
  originalText: string;
  suggestedText: string;
  priority: number;
}

export interface SuggestionsResponse {
  jobId: string;
  suggestionCount: number;
  suggestions: Suggestion[];
  message: string;
  /** "pending" while the review is still running; see SuggestionStatuses on the backend. */
  suggestionsStatus?: string;
  /** True while more suggestions may still arrive for this job. */
  isGenerating?: boolean;
  /** The review finished and found nothing to improve: the translation is good as it is. */
  nothingToSuggest?: boolean;
  /** The review job has expired (translations older than a couple of hours). */
  expired?: boolean;
  canRegenerate?: boolean;
}

export interface SuggestionsResponseProcessing {
  jobId: string;
  status: string;
  message: string;
}

export interface ApplySuggestionParams {
  chatId: string;
  suggestion: Suggestion;
  targetLanguageId: number;
  outputLanguageId: number;
  editedOriginalText: string;
  editedSuggestedText: string;
  currentDocumentContent: string;
}


export interface ApplySuggestionResponse {
  updatedContent: string;
  success: boolean;
  errorMessage: string | null;
  newSuggestions: Suggestion[];
  changeDescription: string;
}

export type NameTranslationType = "Person" | "Organization";

export interface NameTranslationItem {
  original: string;
  translation: string;
  type: NameTranslationType;
  /**
   * The name search could not read it with confidence. Left empty, the translation shows a red
   * "[სახელი]" in its place instead of a guess.
   */
  unsure?: boolean;
  /** The name search's best reading of an unsure name, shown as a hint only. Never sent as the rendering. */
  suggestion?: string;
}

export interface DocumentTranslateWithUriParams {
  fileUri: string;
  mimeType: string;
  fileName?: string;
  TargetLanguageId: number;
  OutputLanguageId: number;
  OutputFormat: number;
  model: number;
  pageCount?: number;
  nameTranslations?: NameTranslationItem[];
  /** Omitted to let the model detect the source language. */
  sourceLanguageId?: number;
  /** Free-text notes for the translator; the backend caps them at 4000 characters. */
  instructions?: string;
  /** What the user confirmed from /Document/analyze. */
  brief?: DocumentBrief;
  /** A translation template to translate against, usually the one the analysis matched. */
  templateId?: string;
}

/** A correction the verification pass made before delivery; undo is the same replacement reversed. */
export interface AutoFix {
  id: string;
  kind: string;
  title: string;
  problem: string;
  originalText: string;
  fixedText: string;
}

/** What the verification pass did; absent on translations that never went through it. */
export interface VerificationSummary {
  ran: boolean;
  found: number;
  fixed: number;
  handedOn: number;
  failureReason?: string | null;
}

export interface TermTranslationItem {
  original: string;
  translation: string;
  note?: string | null;
}

export interface AnalysisQuestion {
  question: string;
  options: string[];
}

/** POST /Document/analyze: one read of the prepared file, before anything is paid for. */
export interface DocumentAnalysis {
  documentType: string | null;
  summary: string | null;
  detectedSourceLanguage: string | null;
  /** The document is already in the target language, so translating it would change nothing. */
  sameLanguageAsTarget?: boolean;
  /** The same content is carried in two languages; the translation keeps only the target's. */
  isBilingual?: boolean;
  detectedSourceLanguageId?: number | null;
  domain: string | null;
  register: string | null;
  layout: {
    tables: number;
    hasStamps: boolean;
    hasSignatures: boolean;
    hasHandwriting: boolean;
    isScanned: boolean;
  };
  names: NameTranslationItem[];
  terms: TermTranslationItem[];
  questions: AnalysisQuestion[];
  /** Set only when the document is an instance of an active translation template. */
  matchedTemplateId?: string | null;
  matchedTemplateName?: string | null;
}

export interface BriefAnswer {
  question: string;
  answer: string;
}

/** The confirmed parts of a DocumentAnalysis, sent back with the translation. */
export interface DocumentBrief {
  documentType?: string;
  domain?: string;
  register?: string;
  terms: TermTranslationItem[];
  answers: BriefAnswer[];
}

/**
 * Response from POST /Document/prepare-upload. `pageCount` is authoritative —
 * it is what the server bills, and it ignores whatever the client sends to
 * translate-with-uri.
 */
export interface PrepareUploadResponse {
  success: boolean;
  fileUri: string;
  mimeType: string;
  pageCount: number;
  fileName: string;
  errorMessage: string | null;
}