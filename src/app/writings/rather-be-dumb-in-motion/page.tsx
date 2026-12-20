import type { Metadata } from "next";
import {
  Reflections2026Content,
  reflectionDescription,
  reflectionTitle,
} from "@/content/reflections-2026";

export const metadata: Metadata = {
  title: reflectionTitle,
  description: reflectionDescription,
  alternates: { canonical: "/writings/rather-be-dumb-in-motion/" },
  openGraph: {
    type: "article",
    title: reflectionTitle,
    description: reflectionDescription,
    url: "/writings/rather-be-dumb-in-motion/",
    publishedTime: "2026-12-21",
    authors: ["Dun Li Chan"],
    images: [{ url: "/assets/dun-li-chan-icon-apple.png", alt: "Dun Li Chan" }],
  },
  twitter: {
    card: "summary_large_image",
    title: reflectionTitle,
    description: reflectionDescription,
    images: ["/assets/dun-li-chan-icon-apple.png"],
  },
};

export default function Reflections2026Page() {
  return <Reflections2026Content />;
}
