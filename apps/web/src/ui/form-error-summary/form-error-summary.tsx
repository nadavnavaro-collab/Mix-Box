import type { MouseEvent } from 'react';
import { Alert } from '../alert';
import { UI_COPY } from '../copy';

/** A field the summary names: its form `name` and its visible label. */
export type InvalidField = { name: string; label: string };

export type FormErrorSummaryProps = {
  /** The invalid fields, in the form's order; none hides the summary. */
  fields: InvalidField[];
  /** Move focus to the field the customer picked. */
  onPick: (name: string) => void;
  /**
   * The failed submit's number: a new one shows the summary again and
   * focuses it. Fixing fields in between only updates the list.
   */
  showKey?: number;
};

/** Above a form after a failed submit: how many fields to fix, a link to each. */
export function FormErrorSummary({
  fields,
  onPick,
  showKey = 0,
}: FormErrorSummaryProps) {
  if (fields.length === 0) return null;
  const pick = (event: MouseEvent<HTMLAnchorElement>, name: string) => {
    // The link only moves focus; the address bar stays as it is
    event.preventDefault();
    onPick(name);
  };
  return (
    <Alert
      tone="danger"
      title={UI_COPY.fieldsToFix(fields.length)}
      focusOnShow
      showKey={showKey}
    >
      <ul className="m-0 flex flex-col gap-0.5 ps-5 text-message">
        {fields.map(({ name, label }) => (
          <li key={name}>
            <a
              href={`#${name}`}
              onClick={(event) => pick(event, name)}
              className="font-semibold text-danger-ink underline hover:text-danger"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </Alert>
  );
}
