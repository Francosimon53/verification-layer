/**
 * Passwords and keys, replaced before any code goes to the AI.
 *
 * It hides one too many rather than one too few: a hidden word costs the AI some context,
 * and a password that was sent can't be taken back. It still can't know them all.
 */

/** Languages that put text in quotes. In any other file, `password: hunter2` is a password. */
const CODE_FILE =
  /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|java|kts?|scala|groovy|go|rs|cs|swift|c|cc|cpp|h|hpp|dart|exs?|sql|html?|s?css|less)$/i;
const ENV_FILE = /(?:^|[\\/])[^\\/]*\.env(?:\.[\w-]+)*$/i;
/** In the rest, a value that starts with one of these is a list, an object, a block or a note. */
const STRUCTURE = /^[[{|>!&*#]/;
const PLAIN_FILE = /\.(?:properties|ini|conf|cfg)$/i;

const PRIVATE_KEY =
  /(-----BEGIN [A-Z ]*PRIVATE KEY-----)((?:\\[nr]|[\w\s+/=:,.-])*?)(?=-----END|["'`]|(?![\w\s+/=:,.\\-])|$(?![\s\S]))/g;

/** What these start with gives them away, whatever they are called. */
const KNOWN = new RegExp(
  [
    'sk-[\\w-]{16,}', // Anthropic, OpenAI
    '[prs]k_(?:live|test)_\\w{10,}', // Stripe
    'whsec_\\w{10,}',
    'gh[oprsu]_\\w{20,}', // GitHub
    'github_pat_\\w{20,}',
    'glpat-[\\w-]{10,}', // GitLab
    'xox[a-z]-[\\w-]{10,}', // Slack
    'AIza[\\w-]{20,}', // Google
    'A[KS]IA[A-Z\\d]{12,}', // AWS
    'SG\\.[\\w-]{10,}\\.[\\w-]{10,}', // SendGrid
    'eyJ[\\w-]{8,}(?:\\.[\\w-]+){0,2}', // JSON web tokens
    '(?:npm|hf|sbp|sb_secret)_\\w{16,}',
    '[\\da-f]{8}-(?:[\\da-f]{4}-){3}[\\da-f]{12}',
  ]
    .map((start) => `(?<![\\w-])${start}`)
    .concat('\\$2[aby]\\$\\d\\d\\$[./\\w]{53}', '(?<=hooks\\.slack\\.com/services/)[\\w/]+') // bcrypt, Slack
    .join('|'),
  'g'
);

const NAME = '(?<![\\w$.-])([A-Za-z_$][\\w$.-]{0,80})';
const QUOTED = (group: number) => `(["'\`])((?:\\\\.|(?!\\${group})[^\\\\\\n])*)\\${group}`;

/** A name, what joins it to its value, and the value: `password: string = '…'`, `getenv("KEY", "…")`. */
const NAMED = new RegExp(
  `${NAME}((?:\\(\\))?["'\`)\\]]{0,4}(?:\\s{0,3}:?\\s{0,3}(?:string|str|any|is|was)\\b)?[\\s:=,([{|!?>]{0,60})${QUOTED(3)}`,
  'gi'
);
const PAIRED = new RegExp(
  `\\b((?:name|key)["']?\\s{0,3}[:=]\\s{0,3}["']?)([\\w.-]{1,80})(["']?[\\s,]{1,60}["']?value["']?\\s{0,3}[:=]\\s{0,3})(?:${QUOTED(4)}|([^\\s"'\`][^\\n]*))`,
  'gi'
);
const NEXT_IN_LIST = new RegExp(`\\s{0,60},\\s{0,60}${QUOTED(1)}`, 'y');
const COMPARED = new RegExp(`(?<!\\\\)${QUOTED(1)}(?=\\s{0,3}[!=]==?\\s{0,3}([\\w$.]{1,80}(?:\\[["'\`][\\w-]{1,80})?))`, 'g');

/** dbPassword, API_KEY and smtp-pass are secrets. compass, author and sortKey are not. */
function isSecretName(name: string): boolean {
  if (/^(?:SECRET|PHI_[A-Z]+)_\d+$/.test(name)) return false; // what we put in their place
  const words = name
    .replace(/([a-z\d])([A-Z])|([A-Z])(?=[A-Z][a-z])/g, '$1$3 $2')
    .replace(/[^A-Za-z]+/g, ' ')
    .trim()
    .toLowerCase();
  return (
    /pass(?:word|wd|phrase|code)|secret|credential/.test(words) ||
    /\b(?:pass|pin|tokens?|authorization)\b|(?:token|pwd)\b/.test(words) ||
    /\b(?:api|app|access|account|admin|auth|client|consumer|encryption|hmac|jwt|license|master|private|role|service|session|shared|signing|ssh|webhook) ?keys?\b/.test(words)
  );
}

/** `${password}`, `$1`, `{{ token }}` and `<your key>` name a secret without giving it. */
const isReference = (value: string) =>
  /^\s*(?:\$\{[^}'"`]*\}|\$\{\{[^}]*\}\}|\$[A-Z\d_]+|\$\([^)]*\)|%[\w.]+%|\{\{[^}]*\}\}|<[^<>]*>|process\.env\.\w+)\s*$/.test(value);

/** `typeof token === 'string'`, `Buffer.from(token, 'base64')`, `password: null`. */
const NEVER_A_SECRET = /^(?:string|number|boolean|object|function|undefined|null|none|true|false|hex|base64(?:url)?|utf-?8|ascii|latin1|md5|sha-?\d+)$/i;

/** Keys jump between letters and numbers all the time, and words don't. */
function looksRandom(word: string): boolean {
  let jumps = 0;
  let length = 0;
  for (const part of word.split(/[-_+/=]+/)) {
    length += part.length;
    jumps += part.match(/[a-z](?=[A-Z\d])|[A-Z](?=[a-z\d])|\d(?=[A-Za-z])/g)?.length ?? 0;
  }
  const digits = word.match(/\d/g)?.length ?? 0;
  const bothCases = /[a-z]/.test(word) && /[A-Z]/.test(word);
  return bothCases ? digits >= 2 && jumps >= length * 0.45 : digits >= 4 && jumps >= length * 0.25;
}

/** In `'Token: ' + token + '.'`, the code between two texts is not a text. */
const BETWEEN_TEXTS = /^[\s,;)][\s\S]*[\s,(+=:{[]$/;

/** Is the text in quotes the value of the name that starts at `at`? */
function isItsValue(text: string, at: number, name: string, joint: string, value: string): boolean {
  // `a = 'b'`, `a('b')` and `a ?? 'b'` are. `a ? 'b'`, `a > 'b'`, `'a' | 'b'` and `'a''b'` are not.
  if (!/[\s:=,([{|!?]/.test(joint) || /(?<!\?)\?(?!\?)|(?<!\|)\|(?!\|)|(?<!=)>/.test(joint)) return false;
  if (BETWEEN_TEXTS.test(value)) return false;
  // `PASSWORD 'b'` is SQL. `no need to pass "b"` is English.
  if (!joint.trim() && !/password/i.test(name)) return false;
  const nameHasQuotes = /^["'`]/.test(joint);
  if (joint.includes(',')) {
    // `"KEY", "b"` is. In `"the wrong password", "b"` and `"KEY", "b": 1`, it is not.
    if (nameHasQuotes && text[at - 1] !== joint[0]) return false;
    const after = at + name.length + joint.length + value.length + 2;
    if (/^\s*:/.test(text.slice(after, after + 20))) return false;
  }
  // `ok ? 'pass' : 'fail'`
  return !(nameHasQuotes && /^.\s*:/.test(joint) && /\?\s*$/.test(text.slice(Math.max(0, at - 12), at - 1)));
}

export function hideSecrets(code: string, filePath: string): { code: string; found: number } {
  let found = 0;
  const placeholder = () => `[SECRET_${++found}]`;

  /** The value of something called like a secret, in quotes or not. */
  const hide = (value: string): string => {
    if (value.trim().length < 4 || isReference(value) || /\[SECRET_\d+\]/.test(value)) return value;
    if (NEVER_A_SECRET.test(value.trim())) return value;
    const scheme = /^\s*(?:bearer|basic|token)(?:\s+|$)/i.exec(value)?.[0] ?? '';
    const rest = value.slice(scheme.length);
    // In `Bearer ${token}`, only what is written out can be a secret.
    return rest.includes('${')
      ? scheme + rest.replace(/\$\{[^}]*\}|(?:(?!\$\{)[\s\S])+/g, (part) => (part.startsWith('${') ? part : part.trim().length < 4 ? part : placeholder()))
      : scheme + (rest.trim() ? placeholder() : rest);
  };
  const hideIfSecret = (name: string, value: string) => (isSecretName(name) ? hide(value) : value);

  const hideNamed = (text: string): string => {
    let out = '';
    let done = 0;
    NAMED.lastIndex = 0;
    for (let match = NAMED.exec(text); match; match = NAMED.exec(text)) {
      const [, name, joint, , value] = match;
      const start = match.index + name.length + joint.length + 1;
      if (!isSecretName(name) || !isItsValue(text, match.index, name, joint, value)) {
        // In `getenv("KEY", "…")`, the first text is the name of the second one.
        NAMED.lastIndex = start;
        continue;
      }
      out += text.slice(done, start) + hide(value);
      done = start + value.length;
      NEXT_IN_LIST.lastIndex = done + 1;
      for (let next = joint.includes('[') && NEXT_IN_LIST.exec(text); next; next = NEXT_IN_LIST.exec(text)) {
        const end = next.index + next[0].length - 1;
        out += text.slice(done, end - next[2].length) + hide(next[2]);
        done = end;
        NEXT_IN_LIST.lastIndex = end + 1;
      }
      NAMED.lastIndex = done + 1;
    }
    return out + text.slice(done);
  };

  /** `password: hunter2`, with no quotes around it. */
  const hideUnquoted = (text: string): string =>
    text.replace(
      /^([ \t]*(?:-[ \t]+)?(?:export[ \t]+)?["']?)([\w.-]+)(["']?[ \t]*[:=][ \t]*)([^\s"'`][^\n]*)/gm,
      (line: string, before: string, name: string, joint: string, rest: string) => {
        const comment = rest.search(/\s#/);
        const value = comment < 0 ? rest : rest.slice(0, comment);
        const env = ENV_FILE.test(filePath);
        const secret = env ? !/^[a-z][\w+.-]*:\/\//i.test(value) : isSecretName(name);
        if (!secret || (!env && !PLAIN_FILE.test(filePath) && STRUCTURE.test(value))) return line;
        return before + name + joint + hide(value) + rest.slice(value.length);
      }
    );

  let text = code
    .replace(PRIVATE_KEY, (_, begin: string, body: string) => begin + placeholder() + '\n'.repeat(body.split('\n').length - 1))
    // In an address: the password after the user, or a long token in its place
    .replace(/(:\/\/[^\s:/@'"`]{0,200}:)([^\s/'"`]{1,500})@/g, (_, before: string, value: string) => `${before}${isReference(value) ? value : placeholder()}@`)
    .replace(/(:\/\/)([^\s:/@'"`$[\]]{12,500})@/g, (_, before: string) => `${before}${placeholder()}@`)
    .replace(KNOWN, placeholder)
    .replace(/\b(bearer|basic)(\s+)([\w.~+/=-]{8,})/gi, (all: string, scheme: string, space: string, value: string) =>
      /[A-Z\d=]/.test(value) ? scheme + space + placeholder() : all
    )
    // --password hunter2, curl -u admin:hunter2
    .replace(/(?<![\w-])(--[A-Za-z][\w-]{0,60})([= ])([^\s"'`,;()<>[\]{}$-][^\s"'`,;()<>]*)/g, (_, name: string, joint: string, value: string) =>
      name + joint + hideIfSecret(name, value)
    )
    .replace(/((?:^|\s)(?:-u|--user)[ =][^\s:'"`]{1,100}:)([^\s'"`]+)/g, (_, before: string, value: string) => before + hide(value))
    // ?api_key=…, ;Password=…;
    .replace(/(?<=[;?&"'`\s]|^)([A-Za-z_][\w.-]{0,80})=([^\s=;&,'"`()[\]{}<>$#][^\s;&,'"`()[\]{}<>$#]*)(?=[;&#\s"'`]|$)/g, (_, name: string, value: string) =>
      `${name}=${hideIfSecret(name, value)}`
    )
    .replace(/(?<=[;"'`] ?)([A-Za-z_][\w.-]{0,80})=([^\s;"'`=][^;"'`\n]{3,})(?=[;"'`])/g, (_, name: string, value: string) => `${name}=${hideIfSecret(name, value)}`)
    .replace(/(\bIDENTIFIED\s{1,3}(?:WITH\s{1,3}\S{1,80}\s{1,3})?BY\s{1,3})(["'])([^"'\n]{1,200})\2/gi, (_, before: string, quote: string, value: string) => before + quote + hide(value) + quote)
    // ${DB_PASSWORD:-hunter2}
    .replace(/\$\{([\w.]{1,80})(:?[-=])([^}\s]+)\}/g, (_, name: string, joint: string, value: string) => `\${${name}${joint}${hideIfSecret(name, value)}}`)
    .replace(/<([\w:.-]{1,80})>([^<\n]{4,})<\/\1>/g, (_, name: string, value: string) => `<${name}>${hideIfSecret(name, value)}</${name}>`)
    // JSON inside a text: {\"password\":\"…\"}
    .replace(/(?<![\w$.-])([A-Za-z_][\w$.-]{0,80})(\\["']\s{0,3}:\s{0,3}\\["'])((?:(?!\\["'])[^\n])*)/g, (_, name: string, joint: string, value: string) => name + joint + hideIfSecret(name, value))
    // name: DB_PASSWORD, value: …, the way Kubernetes and Docker write it
    .replace(PAIRED, (_, before: string, name: string, joint: string, quote: string | undefined, quoted: string | undefined, plain: string | undefined) =>
      before + name + joint + (quote ? quote + hideIfSecret(name, quoted ?? '') + quote : hideIfSecret(name, plain ?? ''))
    );

  text = hideNamed(text)
    .replace(COMPARED, (_, quote: string, value: string, name: string) => quote + hideIfSecret(name, value) + quote)
    // password = 12345678
    .replace(new RegExp(`${NAME}(["'\`]?\\s{0,3}[:=]{1,3}\\s{0,3})(\\d{4,})(?![\\w.])`, 'g'), (all: string, name: string, joint: string) =>
      isSecretName(name.split(/[._-]|(?=[A-Z][a-z])/).at(-1) ?? '') && !/tokens$/i.test(name) ? name + joint + placeholder() : all
    );

  text = CODE_FILE.test(filePath)
    ? text.replace(/((?:^|\s)(?:\/\/|#\s|\*\s|--\s|<!--))([^\n]*)/gm, (_, start: string, comment: string) =>
        start +
        comment.replace(new RegExp(`${NAME}(\\s{0,3}[:=]\\s{0,3})((?:bearer |basic )?\\S{4,})`, 'gi'), (_all, name: string, joint: string, value: string) =>
          name + joint + hideIfSecret(name, value)
        )
      )
    : hideUnquoted(text);

  text = text.replace(/[\w+/=-]{20,}/g, (word) => (looksRandom(word) ? placeholder() : word));
  return { code: text, found };
}
