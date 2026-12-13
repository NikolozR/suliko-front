"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { marked } = require("marked") as { marked: (src: string, options?: { async?: false }) => string };
import { useEditor, EditorContent, Extension } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
// text-style package (v3) bundles TextStyle + FontFamily + FontSize + Color + LineHeight
import { TextStyle, FontFamily, FontSize, Color, LineHeight } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";

import "./editor.css";
import "./editor-pro.css";
import ToolbarPro from "./ToolbarPro";

/**
 * A translation marks where a page of the original ended with `<hr class="page-break">`, and the
 * PDF starts the next page on a new sheet there. A plain horizontal rule loses the class, so the
 * mark would be gone from the PDF and from the saved translation.
 */
const PageBreakMark = Extension.create({
  name: "pageBreakMark",
  addGlobalAttributes() {
    return [
      {
        types: ["horizontalRule"],
        attributes: {
          pageBreak: {
            default: false,
            parseHTML: (element) => element.classList.contains("page-break"),
            renderHTML: (attributes) => (attributes.pageBreak ? { class: "page-break" } : {}),
          },
        },
      },
    ];
  },
});

export interface NewEditorHandle {
  /** Returns the editor's current content as HTML (same as what copy-paste produces). */
  getHTML: () => string;
}

interface NewEditorProps {
  /** Backend content — markdown or HTML (auto-detected), identical to the previous editor. */
  translatedMarkdown: string;
  /** Fired on every edit with the current HTML — identical to the previous editor. */
  onChange?: (html: string) => void;
  hoveredText?: string | null;
  highlightKey?: number;
}

const NewEditor = forwardRef<NewEditorHandle, NewEditorProps>(function NewEditor(
  { translatedMarkdown, onChange, hoveredText, highlightKey },
  ref
) {
  const isSettingDataRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
      }),
      PageBreakMark,
      Underline,
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      LineHeight.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      Image,
      Link.configure({ openOnClick: false, defaultProtocol: "https" }),
      Placeholder.configure({ placeholder: "Type or paste your content here!" }),
      Subscript,
      Superscript,
    ],
    immediatelyRender: false,
    content: translatedMarkdown || "",
    onUpdate({ editor }) {
      if (!isSettingDataRef.current) {
        onChange?.(editor.getHTML());
      }
    },
    editorProps: {
      attributes: { class: "tiptap-editor" },
    },
  });

  // Expose getHTML() to parent via ref (same content the user would copy-paste into Word)
  useImperativeHandle(
    ref,
    () => ({
      getHTML: () => editor?.getHTML() ?? "",
    }),
    [editor]
  );

  // Sync external content changes — markdown → HTML when it doesn't already look like HTML
  useEffect(() => {
    if (!editor) return;
    const incoming = translatedMarkdown || "";
    const current = editor.getHTML();
    const isHtml = incoming.trimStart().startsWith("<");
    const html = isHtml ? incoming : (marked(incoming, { async: false }) as string);
    if (current !== html) {
      isSettingDataRef.current = true;
      editor.commands.setContent(html);
      isSettingDataRef.current = false;
    }
  }, [editor, translatedMarkdown]);

  // Highlight hovered text via native selection (kept identical to the previous editor)
  useEffect(() => {
    const editorEl = containerRef.current?.querySelector(".tiptap-editor");
    if (!editorEl) return;

    const selection = window.getSelection();

    if (!hoveredText?.trim()) {
      selection?.removeAllRanges();
      return;
    }

    const search = hoveredText.trim();
    const walker = document.createTreeWalker(editorEl, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();

    while (node) {
      const text = node.textContent || "";
      const index = text.indexOf(search);
      if (index !== -1) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + search.length);
        selection?.removeAllRanges();
        selection?.addRange(range);

        const rect = range.getBoundingClientRect();
        const container = (editorEl as HTMLElement).closest(".overflow-y-auto") || editorEl;
        const containerEl = container as HTMLElement;
        const containerRect = containerEl.getBoundingClientRect();
        // A quarter of the way down, so the words are on screen even where the box is taller
        // than the window.
        containerEl.scrollTop += rect.top - containerRect.top - containerRect.height / 4;
        break;
      }
      node = walker.nextNode();
    }
  }, [hoveredText, highlightKey]);

  return (
    <div className="main-container" ref={containerRef}>
      <ToolbarPro editor={editor} />
      <div className="editor-container editor-container_document-editor">
        <div className="editor-container__editor">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
});

export default NewEditor;
