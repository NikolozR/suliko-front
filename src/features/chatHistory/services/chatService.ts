// import { reaccessToken, useAuthStore } from "@/features/auth";
// import { API_BASE_URL } from "@/shared/constants/api";
// import {
//   ChatHistoryPaginationParams,
//   ChatHistoryResponse,
//   SingleChatHistoryResponse,
// } from "../types/types.Chat";

// export const getChatHistory = async (
//   params?: ChatHistoryPaginationParams
// ): Promise<ChatHistoryResponse> => {
//   const endpoint = "/document-translation/chat/user";

//   const { token, refreshToken } = useAuthStore.getState();

//   const headers = new Headers();
//   if (token) {
//     headers.append("Authorization", `Bearer ${token}`);
//   } else {
//     throw new Error("No token found");
//   }

//   // Add query parameters
//   const queryParams = new URLSearchParams({
//     pageSize: (params?.pageSize || 5).toString(),
//     pageNumber: (params?.pageNumber || 1).toString(),
//   });

//   let response = await fetch(
//     `${API_BASE_URL}${endpoint}?${queryParams.toString()}`,
//     {
//       method: "GET",
//       headers,
//       cache: "no-store",
//     }
//   );

//   if (response.status === 401 && token && refreshToken) {
//     try {
//       const newTokens = await reaccessToken(refreshToken) as { token: string; refreshToken: string };
//       const { setToken, setRefreshToken } = useAuthStore.getState();
//       setToken(newTokens.token);
//       setRefreshToken(newTokens.refreshToken);
//       headers.set("Authorization", `Bearer ${newTokens.token}`);
//       response = await fetch(
//         `${API_BASE_URL}${endpoint}?${queryParams.toString()}`,
//         {
//           method: "GET",
//           headers,
//           cache: "no-store",
//         }
//       );
//     } catch {
//       useAuthStore.getState().reset();
//       throw new Error("Token refresh failed");
//     }
//   }

//   if (response.status !== 200) {
//     const errorData = await response.json();
//     throw new Error(errorData.message || "Chat history failed");
//   } else {
//     const data = await response.json();
//     return data;
//   }
// };

// export const getChatById = async (
//   chatId: string
// ): Promise<SingleChatHistoryResponse> => {
//   const endpoint = `/document-translation/chat/${chatId}`;

//   const { token, refreshToken } = useAuthStore.getState();

//   const headers = new Headers();
//   if (token) {
//     headers.append("Authorization", `Bearer ${token}`);
//   } else {
//     throw new Error("No token found");
//   }

//   let response = await fetch(`${API_BASE_URL}${endpoint}`, {
//     method: "GET",
//     headers,
//     cache: "no-store",
//   });
//   if (response.status === 401 && token && refreshToken) {
//     try {
//       const newTokens = await reaccessToken(refreshToken) as { token: string; refreshToken: string };
//       const { setToken, setRefreshToken } = useAuthStore.getState();
//       setToken(newTokens.token);
//       setRefreshToken(newTokens.refreshToken);
//       headers.set("Authorization", `Bearer ${newTokens.token}`);
//       response = await fetch(`${API_BASE_URL}${endpoint}`, {
//         method: "GET",
//         headers,
//         cache: "no-store",
//       });
//     } catch {
//       useAuthStore.getState().reset();
//       throw new Error("Token refresh failed");
//     }
//   }

//   if (response.status !== 200) {
//     const errorData = await response.json();
//     throw new Error(errorData.message || "Failed to fetch chat");
//   } else {
//     const data = await response.json();
//     return data;
//   }
// };



// export const getSingleChatHistoryOriginalFile = async (id: string): Promise<File> => {
//   const endpoint = `/document-translation/chat/${id}/file`;
//   const { token, refreshToken } = useAuthStore.getState();

//   const headers = new Headers();
//   if (token) {
//     headers.append("Authorization", `Bearer ${token}`);
//   } else {
//     throw new Error("No token found");
//   }

//   let response = await fetch(`${API_BASE_URL}${endpoint}`, {
//     method: "GET",
//     headers,
//     cache: "no-store",
//   });

//   if (response.status === 401 && token && refreshToken) {
//     try {
//       const newTokens = await reaccessToken(refreshToken) as { token: string; refreshToken: string };
//       const { setToken, setRefreshToken } = useAuthStore.getState();
//       setToken(newTokens.token);
//       setRefreshToken(newTokens.refreshToken);
//       headers.set("Authorization", `Bearer ${newTokens.token}`);
//       response = await fetch(`${API_BASE_URL}${endpoint}`, {
//         method: "GET",
//         headers,
//         cache: "no-store",
//       });
//     } catch {
//       useAuthStore.getState().reset();
//       throw new Error("Token refresh failed");
//     }
//   }

//   if (response.status !== 200) {
//     const errorData = await response.json();
//     throw new Error(errorData.message || "Chat history failed");
//   } else {
//     const data = await response.blob();
//     return data as File;
//   }
// };



import { reaccessToken, useAuthStore } from "@/features/auth";
import { API_BASE_URL } from "@/shared/constants/api";
import {
  ChatHistoryPaginationParams,
  ChatHistoryResponse,
  CloneReport,
  CloneText,
  SingleChatHistoryResponse,
} from "../types/types.Chat";

/**
 * Centralized authenticated fetch handler
 */
export const fetchWithAuth = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  const {
    token,
    refreshToken,
    setToken,
    setRefreshToken,
    reset,
  } = useAuthStore.getState();

  if (!token) throw new Error("No token found");

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", `Bearer ${token}`);

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  // Handle token expiration
  if (response.status === 401 && refreshToken) {
    try {
      const newTokens = (await reaccessToken(refreshToken)) as {
        token: string;
        refreshToken: string;
      };

      setToken(newTokens.token);
      setRefreshToken(newTokens.refreshToken);

      headers.set("Authorization", `Bearer ${newTokens.token}`);

      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        cache: "no-store",
      });
    } catch {
      reset();
      throw new Error("Token refresh failed");
    }
  }

  return response;
};

/**
 * Get paginated chat history
 */
export const getChatHistory = async (
  params?: ChatHistoryPaginationParams
): Promise<ChatHistoryResponse> => {
  const queryParams = new URLSearchParams({
    pageSize: (params?.pageSize || 5).toString(),
    pageNumber: (params?.pageNumber || 1).toString(),
  });

  if (params?.projectId) {
    queryParams.set("projectId", params.projectId);
  }
  if (params?.unfiledOnly) {
    queryParams.set("unfiledOnly", "true");
  }

  const response = await fetchWithAuth(
    `/document-translation/chat/user?${queryParams.toString()}`
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Chat history failed");
  }

  return response.json();
};

/**
 * Get single chat by ID
 */
export const getChatById = async (
  chatId: string
): Promise<SingleChatHistoryResponse> => {
  const response = await fetchWithAuth(
    `/document-translation/chat/${chatId}`
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Failed to fetch chat");
  }

  return response.json();
};

/**
 * Get original uploaded file
 */
export const getSingleChatHistoryOriginalFile = async (
  id: string
): Promise<File> => {
  const response = await fetchWithAuth(
    `/document-translation/chat/${id}/file`
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Chat history failed");
  }

  const blob = await response.blob();
  return blob as File;
};

/**
 * Upload the original source file for a chat so it can be previewed later on any device.
 * URI-based (Gemini Files API) translations don't send the file bytes to the backend during
 * translation, so we store them separately here. The backend keeps them for ~1 month.
 */
export const uploadOriginalForChat = async (
  chatId: string,
  file: File
): Promise<void> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetchWithAuth(
    `/document-translation/chat/${chatId}/file`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      errorData.Message || errorData.message || "Failed to store original document"
    );
  }
};

/**
 * Save the Word file the Word editor wrote for a translation, together with the HTML the rest
 * of the site works on (that HTML is the translation's content from now on). The server keeps
 * the Word file only while the content is still that HTML, so opening the translation again
 * shows it as it was left (headers, footers, page breaks) unless something else changed it.
 */
export const saveChatDocument = async (
  chatId: string,
  html: string,
  docx: Blob
): Promise<void> => {
  const form = new FormData();
  form.append("file", docx, "translation.docx");
  form.append("html", html);

  const response = await fetchWithAuth(`/document-translation/chat/${chatId}/document`, {
    method: "PUT",
    body: form,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.Message || errorData.message || "Failed to update document content");
  }
};

/**
 * The Word file kept with a translation, or null when there is none that is current (the
 * server says 404 then; the translation opens from its HTML instead).
 */
export const getChatDocument = async (chatId: string): Promise<Blob | null> => {
  const response = await fetchWithAuth(`/document-translation/chat/${chatId}/document`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Failed to load the saved document");
  return response.blob();
};

/** The translated PDF of a translation made in the document's own design. */
export const getClonedPdf = async (chatId: string): Promise<Blob> => {
  const response = await fetchWithAuth(`/document-translation/chat/${chatId}/clone`);
  if (!response.ok) throw new Error("Failed to load the translated PDF");
  return response.blob();
};

/** A clone's text, piece by piece, for its owner to correct. */
export const getCloneText = async (chatId: string): Promise<CloneText> => {
  const response = await fetchWithAuth(`/Document/clone/${chatId}/units`);
  if (!response.ok) throw new Error("Failed to load the text");
  return (await response.json()) as CloneText;
};

/** Why a rebuild was refused; `code` is the API's, lower case, or "unknown". */
export class CloneRebuildError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "CloneRebuildError";
  }
}

/**
 * Makes the clone's PDF again with the corrected pieces, in the same design. Free. The new PDF
 * replaces the old one: fetch it again with getClonedPdf.
 */
export const rebuildClone = async (chatId: string, translations: Record<string, string>): Promise<CloneReport> => {
  const response = await fetchWithAuth(`/Document/clone/${chatId}/rebuild`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ translations }),
  });
  const body = await response.text();
  let parsed: { code?: string; error?: string; message?: string; report?: CloneReport } | null = null;
  try {
    parsed = JSON.parse(body);
  } catch {
    // Not JSON: a proxy's page, or an API without this endpoint.
  }
  if (response.ok && parsed?.report) return parsed.report;
  if (response.status === 429) throw new CloneRebuildError(parsed?.message ?? "", "too_many_attempts");
  if (response.status === 404 && !parsed?.code) throw new CloneRebuildError("", "unavailable");
  throw new CloneRebuildError(parsed?.message ?? body, (parsed?.code ?? "unknown").toLowerCase());
};

/** The layout engine's source: its licence (AGPL) says the people using it are offered it. */
export const getLayoutEngineSource = async (): Promise<Blob> => {
  const response = await fetchWithAuth("/Document/clone/source");
  if (!response.ok) throw new Error("Failed to load the source");
  return response.blob();
};

/**
 * Update chat document content
 */
export const updateChatDocumentContent = async (
  chatId: string,
  newContent: string
): Promise<{ success: boolean; message: string }> => {
  const response = await fetchWithAuth(
    `/document-translation/chat/${chatId}/content`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(newContent),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Failed to update document content");
  }

  return response.json();
};

/**
 * Delete a chat (translation)
 */
export const deleteChat = async (
  chatId: string
): Promise<{ success: boolean; message: string }> => {
  const response = await fetchWithAuth(`/document-translation/chat/${chatId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Failed to delete chat");
  }

  return response.json();
};

/**
 * Move a chat (translation) into a project folder, or unfile it (projectId = null)
 */
export const moveChatToProject = async (
  chatId: string,
  projectId: string | null
): Promise<{ success: boolean; message: string }> => {
  const response = await fetchWithAuth(
    `/document-translation/chat/${chatId}/project`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ projectId }),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Failed to move chat");
  }

  return response.json();
};