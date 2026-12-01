import {
  Atom, BookOpen, Box, Braces, Bug, Cloud, Code, Cpu, Database, FileText, FlaskConical, Folder, GitBranch, Globe,
  Hash, Layers, Lightbulb, Lock, Monitor, Network, Package, Palette, Rocket, Server, Settings, Shield, Smartphone,
  Terminal, Wrench, Zap, type LucideIcon,
} from "lucide-react";

// A fixed set: loading any Lucide icon by name would add a chunk per icon to the build.
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  atom: Atom, "book-open": BookOpen, box: Box, braces: Braces, bug: Bug, cloud: Cloud, code: Code, cpu: Cpu,
  database: Database, "file-text": FileText, "flask-conical": FlaskConical, folder: Folder, "git-branch": GitBranch,
  globe: Globe, hash: Hash, layers: Layers, lightbulb: Lightbulb, lock: Lock, monitor: Monitor, network: Network,
  package: Package, palette: Palette, rocket: Rocket, server: Server, settings: Settings, shield: Shield,
  smartphone: Smartphone, terminal: Terminal, wrench: Wrench, zap: Zap,
};

/** Undefined for a name outside the set, including ones like "constructor". */
export const categoryIcon = (name: string | null) =>
  name !== null && Object.hasOwn(CATEGORY_ICONS, name) ? CATEGORY_ICONS[name] : undefined;
