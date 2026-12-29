import type { Metadata } from "next";
import { CrazyflieArticle, title, description } from "@/content/crazyflie";

const path = "/writings/crazyflie-racing/";
const image = {
  url: "/assets/writings/crazyflie/social.jpg",
  width: 1200,
  height: 630,
  alt: "A simulated Crazyflie banking on a course of moving rings",
};

export const metadata: Metadata = {
  title: { absolute: title + " | Dun Li Chan" },
  description,
  alternates: { canonical: path },
  openGraph: {
    type: "article",
    title,
    description,
    url: path,
    publishedTime: "2026-12-28",
    authors: ["Dun Li Chan"],
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [image.url],
  },
};

export default function CrazyfliePostPage() {
  return <CrazyflieArticle />;
}
