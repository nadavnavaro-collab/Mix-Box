/**
 * Moves focus to a form's control by its `name`. A missing name, or a
 * group of controls sharing one (radios), is left alone.
 */
export function focusField(form: HTMLFormElement | null, name: string) {
  const control = form?.elements.namedItem(name);
  if (control instanceof HTMLElement) control.focus();
}
