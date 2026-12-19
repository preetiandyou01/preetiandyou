import { useEffect, useRef, useState } from 'react';
import {
  Bold, Code2, Heading2, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, Pilcrow, Quote, RemoveFormatting, Underline,
} from 'lucide-react';
import { fileToImageDataUrl } from '../../lib/imageFile';
import { adminApi } from '../../lib/adminApi';

// A small WYSIWYG editor for blog posts. The browser's built-in editing
// (contentEditable + execCommand) keeps it light; the server cleans the HTML
// with an allow-list before saving, so pasted junk never reaches the site.

const TOOLS = [
  { cmd: 'formatBlock', arg: 'h2', icon: Heading2, label: 'Heading' },
  { cmd: 'formatBlock', arg: 'h3', icon: Heading3, label: 'Sub-heading' },
  { cmd: 'formatBlock', arg: 'p', icon: Pilcrow, label: 'Paragraph' },
  { cmd: 'bold', icon: Bold, label: 'Bold' },
  { cmd: 'italic', icon: Italic, label: 'Italic' },
  { cmd: 'underline', icon: Underline, label: 'Underline' },
  { cmd: 'insertUnorderedList', icon: List, label: 'Bullet list' },
  { cmd: 'insertOrderedList', icon: ListOrdered, label: 'Numbered list' },
  { cmd: 'formatBlock', arg: 'blockquote', icon: Quote, label: 'Quote' },
  { cmd: 'removeFormat', icon: RemoveFormatting, label: 'Clear formatting' },
];

export default function RichTextEditor({ value, onChange, docKey, onError }) {
  const ref = useRef(null);
  const [html, setHtml] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const savedRange = useRef(null);

  // Load the post's HTML when a different post is opened (not on every keystroke).
  useEffect(() => {
    if (ref.current && !html) ref.current.innerHTML = value || '<p></p>';
    // Enter makes a new <p>, not a <div> (the server drops <div> tags).
    document.execCommand('defaultParagraphSeparator', false, 'p');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the document changes
  }, [docKey, html]);

  const emit = () => onChange(ref.current?.innerHTML || '');

  const remember = () => {
    const sel = window.getSelection();
    if (sel?.rangeCount && ref.current?.contains(sel.anchorNode)) savedRange.current = sel.getRangeAt(0).cloneRange();
  };
  // Put the cursor back only if it left the editor (e.g. after a prompt or file picker).
  const restore = () => {
    const sel = window.getSelection();
    if (sel?.rangeCount && ref.current?.contains(sel.anchorNode)) return;
    ref.current?.focus();
    if (sel && savedRange.current && ref.current?.contains(savedRange.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  };

  const run = (cmd, arg) => {
    restore();
    document.execCommand(cmd, false, arg ? `<${arg}>` : undefined);
    emit();
  };

  const addLink = () => {
    remember();
    const url = window.prompt('Link address (https://… or /page on this site)');
    if (!url) return;
    const clean = url.trim();
    if (!/^(https?:\/\/|\/|mailto:|tel:)/i.test(clean)) {
      onError?.('Link must start with https://, / (a page on this site), mailto: or tel:');
      return;
    }
    restore();
    document.execCommand('createLink', false, clean);
    emit();
  };

  const addImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await fileToImageDataUrl(file);
      const { url } = await adminApi('content.upload', { dataUrl, filename: file.name });
      const alt = window.prompt('Describe the photo in a few words (helps Google and blind readers)', '') || '';
      restore();
      const safeAlt = alt.replace(/[<>"&]/g, '');
      document.execCommand('insertHTML', false, `<figure><img src="${url}" alt="${safeAlt}"><figcaption>${safeAlt}</figcaption></figure><p></p>`);
      emit();
    } catch (error) {
      onError?.(error.message);
    } finally {
      setUploading(false);
    }
  };

  // Paste as plain text with line breaks, so Word/WhatsApp styles do not come along.
  const onPaste = (event) => {
    const text = event.clipboardData?.getData('text/plain');
    if (text == null) return;
    event.preventDefault();
    const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
      .map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`);
    document.execCommand('insertHTML', false, paras.join('') || '');
    emit();
  };

  return (
    <div className={`rte ${html ? 'rte-html' : ''}`}>
      <div className="rte-bar" role="toolbar" aria-label="Formatting">
        {TOOLS.map((t) => (
          <button key={t.label} type="button" title={t.label} aria-label={t.label} disabled={html}
            onMouseDown={(e) => e.preventDefault()} onClick={() => run(t.cmd, t.arg)}>
            <t.icon size={16} />
          </button>
        ))}
        <button type="button" title="Link" aria-label="Add link" disabled={html} onMouseDown={(e) => e.preventDefault()} onClick={addLink}><Link2 size={16} /></button>
        <button type="button" title="Photo" aria-label="Add photo" disabled={html || uploading} onMouseDown={(e) => { e.preventDefault(); remember(); }} onClick={() => fileRef.current?.click()}>
          {uploading ? <span className="spinner" /> : <ImageIcon size={16} />}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={addImage} />
        <span className="rte-spacer" />
        <button type="button" className={html ? 'on' : ''} title="Edit HTML" aria-pressed={html} onClick={() => setHtml((v) => !v)}><Code2 size={16} /> HTML</button>
      </div>
      {html ? (
        <textarea className="rte-source" value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} aria-label="Post HTML" />
      ) : (
        <div
          ref={ref}
          className="rte-area blog-prose"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Post content"
          onInput={emit}
          onBlur={() => { remember(); emit(); }}
          onKeyUp={remember}
          onMouseUp={remember}
          onPaste={onPaste}
        />
      )}
    </div>
  );
}
