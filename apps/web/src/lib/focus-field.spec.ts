import { describe, expect, it } from 'vitest';
import { focusField } from './focus-field';

function form() {
  const element = document.createElement('form');
  element.innerHTML =
    '<input name="city" /><input name="method" type="radio" /><input name="method" type="radio" />';
  document.body.replaceChildren(element);
  return element;
}

describe('focusField', () => {
  it('moves focus to the named control', () => {
    const element = form();
    focusField(element, 'city');
    expect(document.activeElement).toBe(element.elements.namedItem('city'));
  });

  it('does nothing for a name the form lacks, or no form', () => {
    const element = form();
    expect(() => focusField(element, 'street')).not.toThrow();
    expect(() => focusField(null, 'city')).not.toThrow();
    expect(document.activeElement).toBe(document.body);
  });

  it('skips a group of controls that share a name', () => {
    const element = form();
    focusField(element, 'method');
    expect(document.activeElement).toBe(document.body);
  });
});
