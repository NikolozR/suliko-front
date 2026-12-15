import { Suggestion } from "@/features/translation";
import type { AutoFix, VerificationSummary } from "@/features/translation/types/types.Translation";

export type ChatStatus = 'Completed' | 'InProgress' | 'Failed' | 'Queued';

export interface Chat {
    chatId: string;
    title: string;
    originalFileName: string;
    fileType: string;
    targetLanguageName: string;
    targetLanguageId?: number;
    status: ChatStatus;
    createdAt: string;
    lastActivityAt: string;
    hasResult: boolean;
    hasError: boolean;
    projectId?: string | null;
}

export interface ChatDetailed {
    chatId: string;
    jobId: string;
    title: string;
    originalFileName: string;
    fileType: string;
    targetLanguageName: string;
    targetLanguageId?: number;
    sourceLanguageName?: string;
    status: ChatStatus;
    createdAt: string;
    lastActivityAt: string;
    translationResult?: ChatTrnalsationResult;
    fileSizeKB?: number;
    pageCount?: number;
    estimatedWordCount?: number;
    estimatedTimeMinutes?: number;
    projectId?: string | null;
}

export interface ChatTrnalsationResult {
    contentType: string;
    cost: number;
    errorMessage: string | null;
    fileData: string; 
    fileName: string; 
    originalContent: null;
    outputFormat: number;
    success: boolean;
    suggestions: Suggestion[];
    translatedContent: string;
    translationId: string; 
    translationQualityScore: number;
    /** Corrections the verification pass made before delivery. Absent on older translations. */
    autoFixes?: AutoFix[];
    verification?: VerificationSummary | null;
    /** Whether the Word editor has saved a Word file for this translation that is still current. */
    hasEditedDocument?: boolean;
    /** The translation is the customer's own PDF in the other language, fetched with getClonedPdf. */
    hasClonedPdf?: boolean;
    cloneReport?: CloneReport | null;
    /** Whether the clone's text can be corrected and the PDF made again. Absent on older APIs. */
    canEditClone?: boolean;
}

/** One piece of a clone's text. Mixed styles inside it are marked `<s1>…</s1>`. */
export interface CloneUnitText {
    id: string;
    page: number;
    /** What the document said. */
    text: string;
    /** What it says now. */
    translation: string;
    /** Its place on its page in reading order. Missing for a translation not read again since this was added. */
    order?: number | null;
    /** Where it is: left, top, right, bottom as shares of the page's width and height from its top left. */
    box?: number[] | null;
}

/** Why a clone's text cannot be corrected: made before it was kept, or its original was cleared. */
export type CloneEditBlock = "not_a_clone" | "too_old" | "original_removed";

export interface CloneText {
    editable: boolean;
    reason?: CloneEditBlock | null;
    units: CloneUnitText[];
    report?: CloneReport | null;
}

/** What a person should look at in a cloned PDF before using it. */
export interface CloneReport {
    /** The smallest any piece was set at, 1 being its original size. */
    minScale?: number;
    /** Pieces the text did not fit at a readable size: `scale` is how much smaller it was set. */
    warnings: { page: number; text: string; scale: number }[];
    /** Pieces left in the original language. */
    missing: string[];
    /** Pages with nothing but pictures on them: left as they are. */
    pagesWithoutText: number[];
    /** Lines set at an angle: left as they are. */
    rotatedLines: number;
    /** Red "[სახელი]" marks on the PDF: names the translation could not read. Absent on older clones. */
    nameMarks?: number;
    /** Names left out for a red mark that were not found as text: the original picture still shows them. */
    namesNotFound?: number;
}

export interface ChatHistoryResponse {
    success: boolean;
    data: {
        chats: Chat[];
        totalCount: number;
        pageSize: number;
        pageNumber: number;
        hasNextPage: boolean;
    };
}

export interface SingleChatHistoryResponse {
    success: boolean;
    data: ChatDetailed;
}

export interface ChatHistoryPaginationParams {
    pageSize?: number;
    pageNumber?: number;
    projectId?: string;
    unfiledOnly?: boolean;
}