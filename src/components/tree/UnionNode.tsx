"use client";

import { memo } from "react";
import type { UnionShape } from "@/lib/tree-layout";

export interface UnionNodeData {
  shape: UnionShape;
  parentNames: string;
  /** Nombre de descendants masqués, ou null si l'union est dépliée. */
  hiddenCount: number | null;
  onToggle: (unionId: string) => void;
}

export const UnionNode = memo(function UnionNode({ data }: { data: UnionNodeData }) {
  const { shape, parentNames, hiddenCount, onToggle } = data;
  const { color } = shape.union;
  const folded = hiddenCount !== null;
  return (
    <div style={{ width: shape.width, height: shape.height }} className="relative">
      <svg aria-hidden="true" width={shape.width} height={shape.height} className="absolute inset-0 overflow-visible" fill="none" stroke={color} strokeWidth={2}>
        {shape.paths.map((d) => (
          <path key={d} d={d} />
        ))}
        {folded && <path d={`M0 ${shape.anchor}H20`} />}
        {shape.bar && (
          <rect x={0} y={shape.bar.top} width={6} height={shape.bar.bottom - shape.bar.top} fill={color} stroke="none" />
        )}
      </svg>
      {shape.union.childIds.length > 0 && (
        <button
          type="button"
          onClick={() => onToggle(shape.union.id)}
          aria-expanded={!folded}
          aria-label={
            folded
              ? `Déplier la descendance de ${parentNames}, ${hiddenCount} ${hiddenCount > 1 ? "personnes" : "personne"}`
              : `Replier la descendance de ${parentNames}`
          }
          style={{ top: shape.anchor - 12, borderColor: color }}
          className="pointer-events-auto absolute left-3.5 flex h-6 min-w-6 items-center justify-center rounded-full border-2 bg-white px-1 text-[13px] font-bold leading-none text-encre before:absolute before:-inset-1.5 hover:bg-brume"
        >
          {folded ? `+${hiddenCount}` : "−"}
        </button>
      )}
    </div>
  );
});
