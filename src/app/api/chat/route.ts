import { handleVisitorChat } from "@/modules/assistant/server";

export const maxDuration = 80;

export function POST(request: Request) {
  return handleVisitorChat(request);
}
