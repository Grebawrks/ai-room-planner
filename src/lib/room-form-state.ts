/** Shared state shape returned by the room form action. */
export interface RoomFormState {
  status: "idle" | "error";
  message: string | null;
  /** Field name -> validation messages. */
  fieldErrors: Record<string, string[]>;
}

export const initialRoomFormState: RoomFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};
