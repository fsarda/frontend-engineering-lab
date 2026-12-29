import type { Instrument } from "@lab/data-sim";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef, type ReactNode } from "react";

/** Must match the row height in styles.css. */
const ROW_HEIGHT = 32;

export type RowsInDom = "all" | "visible";

interface Props {
  instruments: readonly Instrument[];
  rowsInDom: RowsInDom;
  renderRow(instrument: Instrument, rowIndex: number): ReactNode;
}

export function GridTable({ instruments, rowsInDom, renderRow }: Props) {
  const Body = rowsInDom === "all" ? AllRows : VisibleRows;
  return <Body instruments={instruments} renderRow={renderRow} />;
}

type BodyProps = Omit<Props, "rowsInDom">;

function AllRows({ instruments, renderRow }: BodyProps) {
  return (
    <div className="grid" tabIndex={0} role="region" aria-label="Prices">
      <Table rowCount={instruments.length}>{instruments.map((instrument, index) => renderRow(instrument, index + 2))}</Table>
    </div>
  );
}

function VisibleRows({ instruments, renderRow }: BodyProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: instruments.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  });
  const items = virtualizer.getVirtualItems();
  const before = items[0]?.start ?? 0;
  const after = virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0);

  return (
    <div className="grid" ref={scroller} tabIndex={0} role="region" aria-label="Prices">
      <Table rowCount={instruments.length}>
        <Spacer height={before} />
        {items.map(({ index }) => renderRow(instruments[index]!, index + 2))}
        <Spacer height={after} />
      </Table>
    </div>
  );
}

/** Takes the place of the rows that are not rendered, so the scrollbar keeps its size. */
function Spacer({ height }: { height: number }) {
  if (height <= 0) return null;
  return (
    <tr aria-hidden="true" className="spacer">
      <td colSpan={4} style={{ height }} />
    </tr>
  );
}

function Table({ rowCount, children }: { rowCount: number; children: ReactNode }) {
  return (
    <table aria-rowcount={rowCount + 1}>
      <thead>
        <tr aria-rowindex={1}>
          <th scope="col">Symbol</th>
          <th scope="col">Open</th>
          <th scope="col">Price</th>
          <th scope="col">Change</th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}
