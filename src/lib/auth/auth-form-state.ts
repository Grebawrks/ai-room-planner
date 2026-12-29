/**
 * Shape of the auth form state.
 *
 * Lives in its own module because a `"use server"` file may only export async
 * functions. `initialAuthState` is a plain object used by the client form as the
 * starting value for `useActionState`, so it cannot stay next to the actions.
 */

export interface AuthFormState {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: Record<string, string[]>;
}

export const initialAuthState: AuthFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};
