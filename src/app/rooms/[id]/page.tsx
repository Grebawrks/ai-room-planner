import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { deleteRoomAction } from "@/app/actions";
import { FloorPlan } from "@/components/floor-plan";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { LayoutIssue } from "@/domain/layout/types";
import { roomTypeLabel } from "@/domain/room/constants";
import { getRoomById } from "@/lib/db/rooms";
import { buildRoomPlan } from "@/lib/room-plan";
import { formatArea, formatDimension } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const room = getRoomById(id);

  return { title: room ? room.name : "Room not found" };
}

const SEVERITY_STYLES: Record<LayoutIssue["severity"], string> = {
  error: "border-danger/40 bg-danger/5 text-danger",
  warning: "border-warning/40 bg-warning/5 text-warning",
  info: "border-border-subtle bg-surface-muted text-muted-foreground",
};

const SEVERITY_LABELS: Record<LayoutIssue["severity"], string> = {
  error: "Error",
  warning: "Warning",
  info: "Note",
};

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const room = getRoomById(id);

  if (!room) notFound();

  const plan = buildRoomPlan(room);
  const floorAreaCm2 = room.widthCm * room.lengthCm;
  const usagePercent = Math.round(plan.metrics.floorUsageRatio * 100);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-12">
      <nav aria-label="Breadcrumb" className="text-muted-foreground text-sm">
        <ButtonLink href="/rooms" variant="ghost" size="sm" className="-ml-3">
          &larr; All rooms
        </ButtonLink>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">{room.name}</h1>
          <p className="text-muted-foreground text-sm">
            {roomTypeLabel(room.roomType)} &middot; {formatDimension(room.widthCm)}{" "}
            &times; {formatDimension(room.lengthCm)} &middot; ceiling{" "}
            {formatDimension(room.heightCm)}
          </p>
        </div>

        <form action={deleteRoomAction}>
          <input type="hidden" name="roomId" value={room.id} />
          <Button type="submit" variant="danger" size="sm">
            <Trash2 aria-hidden="true" className="size-4" />
            Delete room
          </Button>
        </form>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Floor plan</CardTitle>
            <CardDescription>
              Top-down view. Items are packed against the walls to keep the centre of the
              room free.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FloorPlan plan={plan} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Metrics</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Floor area</dt>
                  <dd className="font-medium">{formatArea(floorAreaCm2)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Occupied</dt>
                  <dd className="font-medium">
                    {formatArea(plan.metrics.occupiedAreaCm2)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Free floor</dt>
                  <dd className="font-medium">{formatArea(plan.metrics.freeAreaCm2)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Floor usage</dt>
                  <dd className="font-medium">{usagePercent}%</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">Items placed</dt>
                  <dd className="font-medium">{plan.metrics.placedCount}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Validation</CardTitle>
              <CardDescription>
                {plan.issues.length === 0
                  ? "All planning rules are satisfied."
                  : `${plan.issues.length} finding${plan.issues.length === 1 ? "" : "s"} for this plan.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {plan.issues.length === 0 ? (
                <p className="text-success text-sm">
                  No overlaps, no boundary violations, comfortable floor coverage.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {plan.issues.map((issue, index) => (
                    <li
                      key={`${issue.code}-${index}`}
                      className={`rounded-lg border px-3 py-2 text-xs ${SEVERITY_STYLES[issue.severity]}`}
                    >
                      <span className="font-semibold">
                        {SEVERITY_LABELS[issue.severity]}
                      </span>
                      {" \u2014 "}
                      {issue.message}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Placements</CardTitle>
          <CardDescription>
            Position is measured from the top-left corner of the room.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {plan.placements.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Nothing fits in this room with the current selection.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted-foreground text-xs uppercase">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Item
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Size
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Position
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Rotation
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {plan.placements.map((placement) => (
                    <tr key={placement.id} className="border-border-subtle border-t">
                      <td className="py-2 pr-4 font-medium">{placement.name}</td>
                      <td className="text-muted-foreground py-2 pr-4">
                        {formatDimension(placement.widthCm)} &times;{" "}
                        {formatDimension(placement.depthCm)}
                      </td>
                      <td className="text-muted-foreground py-2 pr-4">
                        x {formatDimension(placement.xCm)}, y{" "}
                        {formatDimension(placement.yCm)}
                      </td>
                      <td className="text-muted-foreground py-2">
                        {placement.rotation}&deg;
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
