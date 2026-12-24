import { Fragment, type ReactNode } from 'react';

const WORDS: Record<string, string> = {
  java: 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package permits private protected public record return sealed short static super switch synchronized this throw throws true false try var void while yield',
  c: 'break case char const continue default do double else enum extern float for goto if inline int long register return short signed sizeof static struct switch typedef union unsigned void while bool true false NULL',
  sql: 'select from where insert into values update set delete create table schema role login grant usage on all tables in to primary key not null default check unique index copy with format like including defaults analyze recursive as union join and or references',
  bash: 'if then else fi for do done while until exec set exit',
  python: 'def return if elif else import for in while not and or None True False',
  protobuf: 'message reserved string int64', yaml: '', xml: '', scheme: 'define lambda cond else if let begin quote define-syntax syntax-rules',
};
const COMMENT: Record<string, string> = { java: '//[^\\n]*|/\\*[\\s\\S]*?\\*/', c: '//[^\\n]*|/\\*[\\s\\S]*?\\*/', protobuf: '//[^\\n]*', sql: '--[^\\n]*', bash: '(?<![$\\w{])#[^\\n]*', python: '#[^\\n]*', yaml: '#[^\\n]*', scheme: ';[^\\n]*', xml: '<!--[\\s\\S]*?-->' };

export function highlight(code: string, lang: string): ReactNode {
  const words = new Set((WORDS[lang] ?? '').split(' ').flatMap(w => lang === 'sql' ? [w, w.toUpperCase()] : [w]));
  const quote = lang === 'scheme' ? '"(?:\\\\.|[^"\\\\])*"' : `"""[\\s\\S]*?"""|"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'`;
  const re = new RegExp(`(${COMMENT[lang] ?? '$^'})|(${quote})|(@\\w+)|([A-Za-z_][\\w-]*)`, 'g');
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of code.matchAll(re)) {
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'a' : words.has(m[0]) ? 'k' : '';
    if (!cls) continue;
    out.push(code.slice(at, m.index), <span key={m.index} className={cls}>{m[0]}</span>);
    at = m.index + m[0].length;
  }
  out.push(code.slice(at));
  return out.map((n, i) => <Fragment key={i}>{n}</Fragment>);
}

/** `code` and **bold** inside a sentence. */
export function Inline({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((p, i) =>
    p.startsWith('`') && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code>
      : p.startsWith('**') && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : p)}</>;
}
