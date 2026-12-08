// The query cache tells the screen about new data a moment later (on a timer), not at once. A test
// that checks "nothing changed" after a read must wait for this, inside act, or it passes falsely.
export function screensUpdated() {
  return new Promise((resolve) => setTimeout(resolve, 20));
}
