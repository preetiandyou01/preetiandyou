// Builder form <-> saved gift, for the sections the sender fills in (list, timeline, quiz, text).
import { SECTION_LIMITS } from '../../data/moments';

export const emptyEvent = (title = '', id = Math.random().toString(36).slice(2, 8)) => ({ id, title, date: '', time: '', when: '', text: '', map: '' });

export const emptySection = (sec) => {
  if (sec.type === 'list') return '';
  if (sec.type === 'timeline') return (sec.prompts || ['']).map((title) => ({ when: '', title, text: '' }));
  if (sec.type === 'events') return (sec.prompts || ['']).map((title, i) => emptyEvent(title, `e${i + 1}`));
  if (sec.type === 'quiz') return [{ q: '', options: ['', '', '', ''], answer: 0, reveal: '' }];
  return '';
};

/** Form value -> what the server and the preview take (empty rows dropped). */
export function sectionValue(sec, value) {
  if (sec.type === 'list') return String(value || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, SECTION_LIMITS.list.max);
  if (sec.type === 'timeline') return (Array.isArray(value) ? value : []).filter((x) => x.text?.trim()).map((x) => ({ ...x, title: x.title || x.when || 'A memory' }));
  if (sec.type === 'events') {
    return (Array.isArray(value) ? value : [])
      .map((x) => ({ ...emptyEvent('', x.id), ...x, title: (x.title || '').trim(), map: (x.map || '').trim() }))
      .filter((x) => x.title && (x.date || x.when || x.text.trim()));
  }
  if (sec.type === 'quiz') {
    return (Array.isArray(value) ? value : [])
      .map((x) => {
        const answerText = x.options[x.answer] || '';
        const options = x.options.map((o) => o.trim()).filter(Boolean);
        return { q: x.q.trim(), options, answer: Math.max(0, options.indexOf(answerText.trim())), reveal: x.reveal || '', ok: Boolean(answerText.trim()) };
      })
      .filter((x) => x.q && x.options.length >= 2 && x.ok)
      .map(({ ok: _ok, ...x }) => x);
  }
  return String(value || '').trim();
}

/** Saved value -> form value. */
export function sectionForm(sec, saved) {
  if (saved === undefined || saved === null || (Array.isArray(saved) && !saved.length)) return emptySection(sec);
  if (sec.type === 'list') return saved.join('\n');
  if (sec.type === 'events') return saved.map((x) => ({ ...emptyEvent('', x.id), ...x }));
  if (sec.type === 'quiz') return saved.map((x) => ({ ...x, options: [...x.options, '', '', '', ''].slice(0, 4) }));
  return saved;
}
