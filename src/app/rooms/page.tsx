import { SquareStack } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { roomTypeLabel } from "@/domain/room/constants";
import { formatArea, formatDimension } from "@/lib/utils";
import { listRooms } from "@/lib/db/rooms";
import { buildRoomPlan } from "@/lib/room-plan";

export const metadata: Metadata = {
  title: "Rooms",
};

// Rooms live in a local SQLite file, so this page must render per request
// instead of being frozen into the build output.
export const dynamic = "force-dynamic";

export default function RoomsPage() {
  const rooms = listRooms();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Rooms</h1>
          <p className="text-muted-foreground text-sm">
            Every saved room with its generated floor plan and validation report.
          </p>
        </div>
        <ButtonLink href="/rooms/new">Plan a room</ButtonLink>
      </header>

      {rooms.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SquareStack aria-hidden="true" className="text-muted-foreground size-4" />
              No rooms yet
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <CardDescription>
              Rooms you plan are stored in a local database on this machine. Create the
              first one to see a generated floor plan.
            </CardDescription>
            <ButtonLink href="/rooms/new" size="sm">
              Plan your first room
            </ButtonLink>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const plan = buildRoomPlan(room);
            const errorCount = plan.issues.filter(
              (issue) => issue.severity === "error",
            ).length;
            const warningCount = plan.issues.filter(
              (issue) => issue.severity === "warning",
            ).length;

            return (
              <li key={room.id}>
                <Card className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle>{room.name}</CardTitle>
                    <CardDescription>
                      {roomTypeLabel(room.roomType)} &middot;{" "}
                      {formatDimension(room.widthCm)} &times;{" "}
                      {formatDimension(room.lengthCm)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
                    <dl className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Floor area</dt>
                        <dd className="font-medium">
                          {formatArea(room.widthCm * room.lengthCm)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Items placed</dt>
                        <dd className="font-medium">{plan.metrics.placedCount}</dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center gap-2">
                      {errorCount === 0 && warningCount === 0 ? (
                        <span className="bg-success/10 text-success rounded-full px-2.5 py-1 text-xs font-medium">
                          Plan valid
                        </span>
                      ) : (
                        <>
                          {errorCount > 0 ? (
                            <span className="bg-danger/10 text-danger rounded-full px-2.5 py-1 text-xs font-medium">
                              {errorCount} error{errorCount === 1 ? "" : "s"}
                            </span>
                          ) : null}
                          {warningCount > 0 ? (
                            <span className="bg-warning/10 text-warning rounded-full px-2.5 py-1 text-xs font-medium">
                              {warningCount} warning{warningCount === 1 ? "" : "s"}
                            </span>
                          ) : null}
                        </>
                      )}
                    </div>

                    <ButtonLink href={`/rooms/${room.id}`} variant="secondary" size="sm">
                      Open plan
                    </ButtonLink>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
