"use client";

import { registerLicense, Telemetry } from "@syncfusion/ej2-base";
import {
  type DocumentEditor,
  DocumentEditorContainerComponent,
  Ribbon,
  Toolbar,
  type ToolbarItem,
} from "@syncfusion/ej2-react-documenteditor";
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { sfdtToHtml } from "./sfdtToHtml";

// The editor's own style sheets: the container pulls widgets from several
// packages, and each brings its own. Loaded with this component, which is only
// ever imported where the editor is shown, never for the rest of the site.
// The Fluent 2 theme, which is Office's own look and, unlike Material, fetches
// no web font from Google.
import "@syncfusion/ej2-fluent2-theme/styles/base/base.css";
import "@syncfusion/ej2-fluent2-theme/styles/button/button.css";
import "@syncfusion/ej2-fluent2-theme/styles/check-box/check-box.css";
import "@syncfusion/ej2-fluent2-theme/styles/radio-button/radio-button.css";
import "@syncfusion/ej2-fluent2-theme/styles/switch/switch.css";
import "@syncfusion/ej2-fluent2-theme/styles/input/input.css";
import "@syncfusion/ej2-fluent2-theme/styles/textbox/textbox.css";
import "@syncfusion/ej2-fluent2-theme/styles/textarea/textarea.css";
import "@syncfusion/ej2-fluent2-theme/styles/numerictextbox/numerictextbox.css";
import "@syncfusion/ej2-fluent2-theme/styles/maskedtextbox/maskedtextbox.css";
import "@syncfusion/ej2-fluent2-theme/styles/popup/popup.css";
import "@syncfusion/ej2-fluent2-theme/styles/spinner/spinner.css";
import "@syncfusion/ej2-fluent2-theme/styles/dialog/dialog.css";
import "@syncfusion/ej2-fluent2-theme/styles/tooltip/tooltip.css";
import "@syncfusion/ej2-fluent2-theme/styles/drop-down-base/drop-down-base.css";
import "@syncfusion/ej2-fluent2-theme/styles/drop-down-list/drop-down-list.css";
import "@syncfusion/ej2-fluent2-theme/styles/combo-box/combo-box.css";
import "@syncfusion/ej2-fluent2-theme/styles/auto-complete/auto-complete.css";
import "@syncfusion/ej2-fluent2-theme/styles/multi-select/multi-select.css";
import "@syncfusion/ej2-fluent2-theme/styles/list-view/list-view.css";
import "@syncfusion/ej2-fluent2-theme/styles/list-box/list-box.css";
import "@syncfusion/ej2-fluent2-theme/styles/calendar/calendar.css";
import "@syncfusion/ej2-fluent2-theme/styles/datepicker/datepicker.css";
import "@syncfusion/ej2-fluent2-theme/styles/timepicker/timepicker.css";
import "@syncfusion/ej2-fluent2-theme/styles/color-picker/color-picker.css";
import "@syncfusion/ej2-fluent2-theme/styles/slider/slider.css";
import "@syncfusion/ej2-fluent2-theme/styles/toolbar/toolbar.css";
import "@syncfusion/ej2-fluent2-theme/styles/tab/tab.css";
import "@syncfusion/ej2-fluent2-theme/styles/menu/menu.css";
import "@syncfusion/ej2-fluent2-theme/styles/context-menu/context-menu.css";
import "@syncfusion/ej2-fluent2-theme/styles/drop-down-button/drop-down-button.css";
import "@syncfusion/ej2-fluent2-theme/styles/split-button/split-button.css";
import "@syncfusion/ej2-fluent2-theme/styles/button-group/button-group.css";
import "@syncfusion/ej2-fluent2-theme/styles/h-scroll/h-scroll.css";
import "@syncfusion/ej2-fluent2-theme/styles/v-scroll/v-scroll.css";
import "@syncfusion/ej2-fluent2-theme/styles/toast/toast.css";
import "@syncfusion/ej2-fluent2-theme/styles/message/message.css";
import "@syncfusion/ej2-fluent2-theme/styles/ribbon/ribbon.css";
import "@syncfusion/ej2-fluent2-theme/styles/document-editor/document-editor.css";
import "@syncfusion/ej2-fluent2-theme/styles/document-editor-container/document-editor-container.css";

// The licence key is version-specific (it must be for the major version
// installed, 36) and is meant to be in the browser's code: it is a public
// build-time setting, not a secret. Without one the editor runs in evaluation
// mode and says so on the page.
const licenseKey = process.env.NEXT_PUBLIC_SYNCFUSION_LICENSE_KEY;
if (licenseKey) registerLicense(licenseKey);
// Since 36.1 the editor reports usage to Syncfusion unless it is told not to.
Telemetry.disable();

// The short toolbar for the editor beside the original, the ribbon for the full page.
DocumentEditorContainerComponent.Inject(Toolbar, Ribbon);

/**
 * The toolbar of the compact editor beside the original: what is wanted for
 * correcting a translation in place. The full page has the whole ribbon.
 */
const COMPACT_ITEMS: ToolbarItem[] = [
  "Undo",
  "Redo",
  "Separator",
  "Image",
  "Table",
  "Hyperlink",
  "Separator",
  "Header",
  "Footer",
  "PageSetup",
  "PageNumber",
  "Break",
  "Separator",
  "Find",
];

/**
 * Runs work the page asked of the editor (not the person typing in it) without
 * the editor taking the keyboard focus. Selecting text makes it focus itself,
 * and the browser then scrolls the page back to the editor: whoever was further
 * down, among the suggestions, was thrown back up.
 */
function withoutFocus<T>(editor: DocumentEditor, work: () => T): T {
  const helper = editor.documentHelper;
  const updateFocus = helper.updateFocus;
  helper.updateFocus = () => {};
  try {
    return work();
  } finally {
    helper.updateFocus = updateFocus;
  }
}

export interface WordEditorHandle {
  /** The document as it stands now, as a Word file. */
  toDocx(): Promise<Blob>;
  /** The document in the editor's own format (JSON text), for opening it again as it is. */
  serialize(): string;
  /** The document as the plain HTML the rest of the site works on (see `sfdtToHtml`). */
  getHTML(): string;
  print(): void;
  /**
   * Replaces every occurrence of the text. Answers with a function that takes the change back
   * (false once something else has been edited since), or null when there was none.
   */
  replaceText(find: string, replacement: string): (() => boolean) | null;
  /** Selects the first occurrence and scrolls to it, or clears the mark with null. */
  highlight(text: string | null): void;
}

/**
 * The Word editor: Syncfusion's Document Editor, working on the translation
 * itself, so what is corrected here is what the client is sent.
 *
 * It is told the document in the editor's own format (Api24 turns the
 * translation's HTML into it) and writes a .docx in the browser; it is given no
 * server of its own to call, so what needs one (spelling, pasting Word's
 * formatting from outside, opening other files) is not offered.
 *
 * Client only: it reaches for `window` when it loads. A parent shows it through
 * `next/dynamic` with `ssr: false`, which does not pass a `ref` on, so the
 * handle is an ordinary prop.
 */
export default function WordEditor({
  sfdt,
  mode,
  readOnly = false,
  onChange,
  onOpened,
  scrollerRef,
  handle,
}: {
  /** The document, as the API sends it: the editor's JSON text. */
  sfdt: string;
  /** The whole ribbon (full page) or the short toolbar (beside the original). */
  mode: "full" | "compact";
  readOnly?: boolean;
  /** Called when the person changes the document, not when it is opened. */
  onChange?: () => void;
  /** Called once the document is open (and again if another is opened in its place). */
  onOpened?: () => void;
  /** The element that scrolls the pages, as it appears and goes. */
  scrollerRef?: (element: HTMLElement | null) => void;
  /** What the parent calls to get the document out (see `WordEditorHandle`). */
  handle?: Ref<WordEditorHandle>;
}) {
  const container = useRef<DocumentEditorContainerComponent>(null);
  // Opening a document raises the same event as editing it: ignored until it is open.
  const opened = useRef(false);
  const onOpenedRef = useRef(onOpened);
  onOpenedRef.current = onOpened;

  useImperativeHandle(
    handle,
    () => {
      const editor = () => {
        const found = container.current?.documentEditor;
        if (!found) throw new Error("The editor is not ready.");
        return found;
      };
      return {
        toDocx: async () => editor().saveAsBlob("Docx"),
        serialize: () => editor().serialize(),
        getHTML: () => sfdtToHtml(editor().serialize()),
        print: () => editor().print(),
        replaceText: (find, replacement) => {
          const target = editor();
          const search = target.search;
          if (!search || !find.trim()) return null;
          const count = withoutFocus(target, () => {
            search.findAll(find, "None");
            const found = search.searchResults?.length ?? 0;
            if (found > 0) search.searchResults.replaceAll(replacement);
            search.searchResults?.clear();
            return found;
          });
          if (count === 0) return null;
          // All the replacements are one step of the editor's history.
          const step = target.editorHistory?.undoStack.at(-1);
          return () => {
            const now = container.current?.documentEditor;
            if (!step || !now || now.editorHistory?.undoStack.at(-1) !== step) return false;
            withoutFocus(now, () => now.editorHistory.undo());
            return true;
          };
        },
        highlight: (text) => {
          const target = container.current?.documentEditor;
          const search = target?.search;
          if (!target || !search) return;
          if (!text?.trim()) {
            search.searchResults?.clear();
            return;
          }
          withoutFocus(target, () => {
            search.findAll(text.trim(), "None");
            if ((search.searchResults?.length ?? 0) === 0) return;
            search.searchResults.index = 0;
            // The editor scrolls only as far as needed, which leaves the words on its bottom
            // edge, often off the screen. Coming from the end puts them at the top; then they
            // are eased down to a quarter of the way.
            const helper = target.documentHelper;
            const viewer = helper.viewerContainer;
            viewer.scrollTop = viewer.scrollHeight;
            const end = viewer.scrollTop;
            helper.scrollToPosition(target.selection.start, target.selection.end);
            if (viewer.scrollTop < end) viewer.scrollTop -= viewer.clientHeight / 4;
          });
        },
      };
    },
    [],
  );

  const open = useCallback(() => {
    const editor = container.current?.documentEditor;
    if (!editor) return;
    opened.current = false;
    // It may finish loading after the person has scrolled on to the suggestions.
    withoutFocus(editor, () => {
      editor.open(sfdt);
      editor.isReadOnly = readOnly;
    });
    // Beside the original there is room for a page's width, not for a page at
    // its size: the page is made to fit.
    if (mode === "compact") window.setTimeout(() => withoutFocus(editor, () => editor.fitPage("FitPageWidth")), 250);
    // The first change event of a document is its being opened.
    window.setTimeout(() => {
      opened.current = true;
      editor.enableAutoFocus = true;
      onOpenedRef.current?.();
    }, 300);
  }, [sfdt, readOnly, mode]);

  // Opened when the editor exists, and again if the document is replaced.
  const created = useRef(false);
  useEffect(() => {
    if (created.current) open();
  }, [open]);

  // The element that scrolls the pages, the editor's own, for whoever keeps
  // the original beside it at the same place.
  const found = useRef<HTMLElement | null>(null);
  const reportScroller = useCallback(() => {
    found.current =
      container.current?.element.querySelector<HTMLElement>('[id$="_editor_viewerContainer"]') ??
      null;
    scrollerRef?.(found.current);
  }, [scrollerRef]);
  useEffect(() => () => scrollerRef?.(null), [scrollerRef]);

  // The pane beside the original changes width with the window: refit the page.
  useEffect(() => {
    const element = container.current?.element;
    if (mode !== "compact" || !element) return;
    let timer: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const editor = container.current?.documentEditor;
        if (editor) withoutFocus(editor, () => editor.fitPage("FitPageWidth"));
      }, 200);
    });
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [mode]);

  return (
    <DocumentEditorContainerComponent
      ref={container}
      height="100%"
      width="100%"
      enableToolbar
      toolbarMode={mode === "full" ? "Ribbon" : "Toolbar"}
      toolbarItems={mode === "compact" ? COMPACT_ITEMS : undefined}
      showPropertiesPane={mode === "full"}
      // Long key names: `sfdtToHtml` reads those.
      documentEditorSettings={{ showRuler: mode === "full", optimizeSfdt: false }}
      locale="en-US"
      // Off while it is created, where there is nothing to intercept yet; on once
      // the document is open (see `open`). A click in the page focuses it as ever.
      enableAutoFocus={false}
      created={() => {
        created.current = true;
        open();
        reportScroller();
      }}
      contentChange={() => {
        if (opened.current) onChange?.();
      }}
    />
  );
}
