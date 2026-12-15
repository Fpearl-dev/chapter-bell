import { createFileRoute } from "@tanstack/react-router";
import { ChapterBellApp } from "@/components/bell/shell";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return <ChapterBellApp />;
}
