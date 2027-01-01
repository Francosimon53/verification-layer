/** The model sometimes puts its JSON inside a code block, or says something before it. */
export function readJson<T>(text: string): T {
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as T;
}
