export interface TemplateField {
  key: string;
  label: string;
  description: string;
  order: number;
}

/** A document template, shared (the passport ones) or one a person added for themselves. */
export interface MyTemplate {
  id: string;
  name: string;
  country: string;
  document_type: string;
  docx_file_id: string;
  /** Empty for private templates: download them through `downloadTemplateFile`. */
  docx_file_url: string;
  fields: TemplateField[];
  is_active: boolean;
  is_private: boolean;
  created_at: string;
  updated_at: string;
}

export interface TemplatePayload {
  name?: string;
  document_type?: string;
  country?: string;
  docx_file_id?: string;
  fields?: TemplateField[];
}

export interface UploadedTemplateFile {
  id: string;
  url: string;
  placeholders: string[];
}

export const MAX_TEMPLATE_BYTES = 10 * 1024 * 1024;
