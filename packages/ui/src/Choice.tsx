import { useId } from "react";

interface Props<T extends string | number> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange(value: NoInfer<T>): void;
}

/** The label of the option with this value. */
export function labelOf<T extends string | number>(options: Props<T>["options"], value: T): string {
  return options.find((option) => option.value === value)?.label ?? String(value);
}

/** A small set of options, all visible, of which one is selected. */
export function Choice<T extends string | number>({ label, value, options, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
