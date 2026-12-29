/** F33/F37: how a delivery was handed over, and what the driver still has to do before finishing. */
export const PIN_LENGTH = 4;
export const HANDOVERS = ['left_at_door', 'handed_to_other', 'customer_no_pin'] as const;
export type Handover = (typeof HANDOVERS)[number];
export type Proof = { pin?: string; handover?: Handover; idChecked?: boolean };
type TaskProof = { pinRequired: boolean; pinLocked: boolean; order: { minAge: number | null } };

export const needsProof = (t: TaskProof) => t.pinRequired || !!t.order.minAge;
/** Food with an age limit is handed to a person, never left at the door. */
export const handoversFor = (minAge: number | null) => HANDOVERS.filter((h) => !(minAge && h === 'left_at_door'));

/** The part of the request about the hand-over, or null while something is missing. */
export function proofOf(
  t: TaskProof,
  state: { pin: string; withoutPin: boolean; handover: Handover | null; idChecked: boolean },
): Proof | null {
  const proof: Proof = {};
  if (t.pinRequired) {
    if (state.withoutPin || t.pinLocked) {
      if (!state.handover || !handoversFor(t.order.minAge).includes(state.handover)) return null;
      proof.handover = state.handover;
    } else {
      if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(state.pin)) return null;
      proof.pin = state.pin;
    }
  }
  if (t.order.minAge) {
    if (!state.idChecked) return null;
    proof.idChecked = true;
  }
  return proof;
}
