import { MIN_PARTICIPANTS } from '@mixbox/contracts';
import { Stepper } from '../stepper';
import { BOX_COPY } from '../copy';

export type ParticipantsStepperProps = {
  value: number;
  onChange: (count: number) => void;
  /** A box made for a set count (Date Night): shown, not changed. */
  fixed?: boolean;
};

/** No upper limit (the mission): stock is the practical one. */
export function ParticipantsStepper({
  value,
  onChange,
  fixed = false,
}: ParticipantsStepperProps) {
  const copy = BOX_COPY.participants;
  return (
    <div className="flex flex-col items-center gap-2">
      <Stepper
        value={value}
        min={MIN_PARTICIPANTS}
        onChange={onChange}
        disabled={fixed}
        size="lg"
        labels={{
          more: copy.add,
          less: copy.remove,
          count: copy.count,
          unit: copy.unit,
        }}
      />
      {fixed && (
        <p className="m-0 text-body text-ink-soft">{copy.fixed(value)}</p>
      )}
    </div>
  );
}
