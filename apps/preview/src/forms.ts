/**
 * A sandboxed frame may not submit forms, and then a browser doesn't even tell the page that someone tried.
 * Snow Study's forms never leave the page anyway, so a press of their button is passed on as the submit event itself. Enter in a field presses the button too.
 */
export function submitWithinPage(): void {
  addEventListener("click", (event) => {
    const button = event.target instanceof Element && event.target.closest("button");
    if (!button || button.type !== "submit" || !button.form) return;
    event.preventDefault();
    if (button.form.reportValidity()) button.form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: button }));
  });
}
