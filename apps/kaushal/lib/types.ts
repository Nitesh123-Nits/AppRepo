/** Shared by the build, the site and the tests. The server keeps the same shape (SkillDraft). */
export type Level = "beginner" | "intermediate" | "advanced";
/** official: maintained with this repository. reviewed: community, checked by a moderator. community: community, basic checks only. */
export type Trust = "official" | "reviewed" | "community";
export interface VersionInfo { version: string; date: string; changes: string[] }
export interface SkillMeta {
  slug: string; title: string; summary: string; level: Level;
  /** "category/subcategory" */
  categories: string[]; technologies: string[]; domains: string[]; tags: string[];
  related: string[]; requires: string[]; conflicts: string[];
  securityFocused: boolean; editorsPick: boolean;
  maintainer: string; license: string;
  /** "standard" follows the 20-part template. "domain-pack" is a larger skill with its own reference files. */
  format: "standard" | "domain-pack";
  source?: string;
  versions: VersionInfo[];
}
/** What lists and search need, without the full content. */
export interface CatalogEntry extends SkillMeta { trust: Trust; description: string; version: string; updated: string; files: number; bytes: number }
export interface PackageFile { path: string; content: string }
export interface SkillPackage { slug: string; version: string; files: PackageFile[] }
export interface Category { slug: string; name: string; description: string; children: { slug: string; name: string }[] }
export interface Technology { slug: string; name: string; kind: string; aliases: string[] }
export interface Domain { slug: string; name: string; description: string; aliases: string[] }
export interface Taxonomy { categories: Category[]; technologies: Technology[]; domains: Domain[] }
export interface Collection { slug: string; title: string; summary: string; skills: string[]; domains: string[]; editorsPick: boolean }
