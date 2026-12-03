import { Suggestion } from "@/features/translation";
import type { AutoFix, VerificationSummary } from "@/features/translation/types/types.Translation";

export type ChatStatus = 'Completed' | 'InProgress' | 'Failed' | 'Queued';

export interface Chat {
    chatId: string;
    title: string;
    originalFileName: string;
    fileType: string;
    targetLanguageName: string;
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
}

/** What a person should look at in a cloned PDF before using it. */
export interface CloneReport {
    /** Pieces the text did not fit at a readable size: `scale` is how much smaller it was set. */
    warnings: { page: number; text: string; scale: number }[];
    /** Pieces left in the original language. */
    missing: string[];
    /** Pages with nothing but pictures on them: left as they are. */
    pagesWithoutText: number[];
    /** Lines set at an angle: left as they are. */
    rotatedLines: number;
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