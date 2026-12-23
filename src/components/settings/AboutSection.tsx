import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { SectionCard } from "./SettingsShell";

export const APP_VERSION = "1.0.0";
const LINKS = [{ to: "/impressum", label: "Impressum" }, { to: "/uvjeti", label: "Uvjeti korištenja" }, { to: "/privatnost", label: "Politika privatnosti" }];

const AboutSection = () => (
  <SectionCard title="O aplikaciji">
    <dl className="flex justify-between py-3 border-b border-dash-soft"><dt className="text-dash-muted">Verzija</dt><dd className="font-medium">{APP_VERSION}</dd></dl>
    {LINKS.map(l => <Link key={l.to} to={l.to} className="flex items-center justify-between py-3 border-b border-dash-soft hover:text-primary transition-colors">{l.label}<ChevronRight size={16} className="text-dash-subtle" /></Link>)}
    <p className="text-sm text-dash-subtle mt-6 font-serif">brick.hr · Zagreb</p>
  </SectionCard>
);
export default AboutSection;
