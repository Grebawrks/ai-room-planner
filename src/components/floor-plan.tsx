import type { LayoutPlan, Placement } from "@/domain/layout/types";
import { formatArea, formatDimension } from "@/lib/utils";

/**
 * Top-down floor plan.
 *
 * Rendered as inline SVG so it stays crisp at any zoom, prints cleanly and needs
 * no canvas or third-party charting dependency. The drawing area is padded so
 * wall labels and item outlines are never clipped.
 */

const PADDING_CM = 30;

const CATEGORY_FILLS: Record<string, string> = {
  bed: "var(--plan-item)",
  seating: "var(--plan-item)",
  table: "var(--plan-item)",
  storage: "var(--plan-item-soft)",
  appliance: "var(--plan-item-soft)",
  lighting: "var(--plan-item-soft)",
  decor: "var(--plan-item-soft)",
};

function outlineFor(placement: Placement): string {
  return CATEGORY_FILLS[placement.category] ?? "var(--plan-item)";
}

export function FloorPlan({ plan }: { plan: LayoutPlan }) {
  const { room, placements } = plan;
  const width = room.widthCm + PADDING_CM * 2;
  const height = room.lengthCm + PADDING_CM * 2;

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Floor plan of a ${room.widthCm} by ${room.lengthCm} centimetre room with ${placements.length} placed items`}
        className="border-border-subtle bg-surface-muted h-auto w-full rounded-lg border"
      >
        <title>Generated floor plan</title>

        {/* Floor */}
        <rect
          x={PADDING_CM}
          y={PADDING_CM}
          width={room.widthCm}
          height={room.lengthCm}
          fill="var(--plan-floor)"
          stroke="var(--plan-wall)"
          strokeWidth={4}
          rx={4}
        />

        {/* Network of 1 m grid lines keeps proportions readable. */}
        <g stroke="var(--plan-wall)" strokeOpacity={0.12} strokeWidth={1}>
          {Array.from({ length: Math.floor(room.widthCm / 100) }, (_, index) => {
            const x = PADDING_CM + (index + 1) * 100;
            return (
              <line
                key={`vx-${x}`}
                x1={x}
                y1={PADDING_CM}
                x2={x}
                y2={PADDING_CM + room.lengthCm}
              />
            );
          })}
          {Array.from({ length: Math.floor(room.lengthCm / 100) }, (_, index) => {
            const y = PADDING_CM + (index + 1) * 100;
            return (
              <line
                key={`hy-${y}`}
                x1={PADDING_CM}
                y1={y}
                x2={PADDING_CM + room.widthCm}
                y2={y}
              />
            );
          })}
        </g>

        {placements.map((placement) => (
          <g key={placement.id}>
            <rect
              x={PADDING_CM + placement.xCm}
              y={PADDING_CM + placement.yCm}
              width={placement.widthCm}
              height={placement.depthCm}
              fill={outlineFor(placement)}
              fillOpacity={0.22}
              stroke={outlineFor(placement)}
              strokeWidth={2}
              rx={3}
            />
            <text
              x={PADDING_CM + placement.xCm + placement.widthCm / 2}
              y={PADDING_CM + placement.yCm + placement.depthCm / 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={Math.min(placement.widthCm, placement.depthCm) > 40 ? 13 : 10}
              fill="var(--foreground)"
            >
              {placement.name}
            </text>
          </g>
        ))}

        {/* Dimension labels outside the room. */}
        <text
          x={PADDING_CM + room.widthCm / 2}
          y={PADDING_CM / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={14}
          fill="var(--muted-foreground)"
        >
          {formatDimension(room.widthCm)}
        </text>
        <text
          x={PADDING_CM / 2}
          y={PADDING_CM + room.lengthCm / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={14}
          fill="var(--muted-foreground)"
          transform={`rotate(-90 ${PADDING_CM / 2} ${PADDING_CM + room.lengthCm / 2})`}
        >
          {formatDimension(room.lengthCm)}
        </text>
      </svg>

      <figcaption className="text-muted-foreground text-xs">
        Floor area {formatArea(plan.metrics.occupiedAreaCm2 + plan.metrics.freeAreaCm2)}{" "}
        &middot; {placements.length} item{placements.length === 1 ? "" : "s"} placed
      </figcaption>
    </figure>
  );
}
