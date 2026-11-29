import { useLayoutEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { EditorState } from '@tiptap/pm/state';
import { Slice } from '@tiptap/pm/model';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Bold from '@tiptap/extension-bold';
import HardBreak from '@tiptap/extension-hard-break';
import { BulletList, ListItem, ListKeymap } from '@tiptap/extension-list';
import { Dropcursor, Gapcursor, Placeholder, UndoRedo } from '@tiptap/extensions';
import { docToText, textToDoc, textToPos } from '../richText';
import { stripBold } from '../text';

export const COMMENT_BOX_ID = 'comment-box';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD = IS_MAC ? '⌘' : 'Ctrl';

/** There is one comment box, so the rest of the app reaches it through this. */
let current: Editor | null = null;

/** Puts the cursor at the end of the comment box, e.g. after changing student. */
export function focusCommentBox() {
  requestAnimationFrame(() => current?.commands.focus('end'));
}

/** Selects some comment text in the box and scrolls to it. */
export function selectInCommentBox(text: string) {
  if (!current || !text) return;
  const { text: all, segments } = docToText(current.state.doc);
  const i = all.indexOf(text);
  if (i < 0) return;
  const from = textToPos(segments, i, 'start');
  const to = textToPos(segments, i + text.length, 'end');
  if (from == null || to == null) return;
  current.chain().focus().setTextSelection({ from, to: Math.max(from, to) }).scrollIntoView().run();
}

// Tab leaves the box as before, instead of making a list inside a list.
const FlatListItem = ListItem.extend({
  addKeyboardShortcuts() {
    return { Enter: () => this.editor.commands.splitListItem(this.name) };
  },
});

// Ctrl/⌘+Enter is the app's copy shortcut, so it must not add a line break. Shift+Enter starts a new line like Enter.
const LineBreak = HardBreak.extend({
  addKeyboardShortcuts() {
    return { 'Shift-Enter': () => this.editor.commands.keyboardShortcut('Enter') };
  },
});

// Only what a comment can hold: lines, bullets and bold. Pasted headings, links and so on become plain text.
const extensions = [
  Document, Paragraph, Text, Bold, LineBreak, BulletList, ListKeymap, UndoRedo, Dropcursor, Gapcursor,
  FlatListItem,
  Placeholder.configure({ placeholder: 'Click lines on the right to build the comment, or type here.' }),
];

interface Props {
  /** Changes when the student or subject changes, which starts a fresh undo history. */
  docKey: string;
  comment: string;
  onChange: (text: string) => void;
  label: string;
}

export default function CommentBox({ docKey, comment, onChange, label }: Props) {
  // The text the editor holds, so outside changes can be told apart from typing.
  const lastText = useRef(comment);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions,
    content: textToDoc(comment),
    editorProps: {
      attributes: {
        id: COMMENT_BOX_ID,
        class: 'comment-text',
        lang: 'en-CA',
        spellcheck: 'true',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
      },
      // Pasted plain text keeps its lines, blank lines, bullets and bold.
      clipboardTextParser: (text, _context, _plain, view) =>
        Slice.maxOpen(view.state.schema.nodeFromJSON(textToDoc(text.replace(/\r\n?/g, '\n'))).content),
      // Copied plain text has one line per row and keeps its bullets, like the comment text.
      clipboardTextSerializer: (slice, view) => {
        const doc = view.state.schema.topNodeType.createAndFill(undefined, slice.content);
        return doc ? stripBold(docToText(doc).text) : slice.content.textBetween(0, slice.content.size, '\n', '\n');
      },
    },
    onUpdate: ({ editor }) => {
      const text = docToText(editor.state.doc).text;
      if (text === lastText.current) return;
      lastText.current = text;
      onChangeRef.current(text);
    },
  });

  useLayoutEffect(() => {
    current = editor;
    return () => {
      if (current === editor) current = null;
    };
  }, [editor]);

  // Show outside changes: bank clicks, AI edits, cloud sync, another student.
  const shownKey = useRef(docKey);
  useLayoutEffect(() => {
    if (!editor) return;
    const newDoc = shownKey.current !== docKey;
    shownKey.current = docKey;
    if (!newDoc && comment === lastText.current) return;
    lastText.current = comment;
    if (newDoc) {
      // A new state, so Undo can't bring back the last student's comment.
      const doc = editor.schema.nodeFromJSON(textToDoc(comment));
      editor.view.updateState(EditorState.create({ schema: editor.schema, doc, plugins: editor.state.plugins }));
      editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false).setMeta('preventUpdate', true));
    } else {
      // Kept in the undo history, so Ctrl/⌘+Z can take back a bank click.
      editor.commands.setContent(textToDoc(comment), { emitUpdate: false });
    }
  }, [editor, docKey, comment]);

  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ bold: e?.isActive('bold') ?? false, list: e?.isActive('bulletList') ?? false }),
  });

  // The box grows with the comment, up to a limit set in CSS. Dragging the corner sets the height instead.
  const [manualHeight, setManualHeight] = useState(false);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget;
    const rect = box.getBoundingClientRect();
    if (manualHeight || rect.bottom - e.clientY > 20 || rect.right - e.clientX > 20) return;
    box.style.height = `${box.offsetHeight}px`;
    setManualHeight(true);
  };

  return (
    <>
      <div className="box-tools">
        <button
          type="button"
          className={`btn btn-small ${active?.bold ? 'btn-on' : ''}`}
          // Keep the selection in the box when clicking.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor?.chain().focus().toggleBold().run()}
          title={`${active?.bold ? 'Make the selected text plain again' : 'Make the selected text bold'} (${MOD}+B)`}
        >
          {active?.bold ? 'Remove bold' : <><strong>B</strong> Bold</>}
        </button>
        <button
          type="button"
          className={`btn btn-small ${active?.list ? 'btn-on' : ''}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          title={active?.list ? 'Turn the selected bullets back into plain lines' : 'Turn the selected lines into bullets. Typing "- " at the start of a line works too.'}
        >
          {active?.list ? 'Remove bullets' : '• Bullets'}
        </button>
      </div>
      <div className={`comment-box ${manualHeight ? 'comment-box-manual' : ''}`} onPointerDown={onPointerDown}>
        <EditorContent editor={editor} />
      </div>
    </>
  );
}
