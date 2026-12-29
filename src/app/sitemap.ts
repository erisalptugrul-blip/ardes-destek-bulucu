import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listPublicPrograms } from "@/modules/programs/queries";
import { siteUrl } from "@/modules/site/url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = siteUrl();
  const pages = ["", "/eslestir", "/destekler", "/cagri-takvimi", "/iller", "/hazirlik", "/kvkk"];
  const programs = await listPublicPrograms(new Date());
  return [...pages.map((p) => ({ url: base + p })), ...programs.map((p) => ({ url: `${base}/destekler/${p.slug}` }))];
}
