import { requireIdentity } from "../../cursor/identity.js";

export async function requireViewer(request: Request) {
  return requireIdentity(request);
}

export function writesBlocked(identity: { stage?: string }): boolean {
  return identity.stage === "preview";
}
