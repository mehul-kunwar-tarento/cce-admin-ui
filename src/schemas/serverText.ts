// Java's String.trim(), which the server uses: removes only characters up to U+0020 (spaces,
// tabs, line breaks) from both ends. JavaScript's trim() also removes e.g. a non-breaking space,
// so using it would refuse values the server accepts.
export function trimLikeServer(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && text.charCodeAt(start) <= 32) {
    start++;
  }
  while (end > start && text.charCodeAt(end - 1) <= 32) {
    end--;
  }
  return text.slice(start, end);
}
