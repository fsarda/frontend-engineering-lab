import type { ReactNode } from "react";

interface Props {
  caption: string;
  /** `text` aligns a column to the left. Numbers go to the right. */
  columns: readonly { label: string; text?: boolean }[];
  rows: readonly { key: string; cells: readonly ReactNode[] }[];
}

/** A table whose first column names each row. */
export function Table({ caption, columns, rows }: Props) {
  return (
    <div className="scroll">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ label, text }) => (
              <th scope="col" key={label} className={text ? "text" : undefined}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells: [name, ...cells] }) => (
            <tr key={key}>
              <th scope="row">{name}</th>
              {cells.map((cell, index) => (
                <td key={columns[index + 1]?.label} className={columns[index + 1]?.text ? "text" : undefined}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
