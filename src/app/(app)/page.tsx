import { ChatPageClient } from "@/components/chat/ChatPageClient";

export const metadata = {
  title: "Ask AI",
  description:
    "Chat with an AI fishing assistant about BC tidal and freshwater fishing",
};

export default function HomePage() {
  return <ChatPageClient />;
}
