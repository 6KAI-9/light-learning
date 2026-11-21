// Useful links (NAV-2): the official sites a student may need, from the pack on the phone, each with one line of what it is for.
// They open the site itself, which needs a network; the page says so on every link.
import { Accessibility, Award, BookOpen, ExternalLink, FileText, GraduationCap, Landmark, Link2, MapPin, Wrench, type LucideIcon } from 'lucide-react';
import { useAppOptional } from '../state/AppContext';
import { usePackLinks, visibleLinks } from '../state/pack-extras';
import { useLabel } from './labels';
import { VoiceToggle } from './VoiceToggle';

/** The icon names a pack's `icon` field may use (Lucide, kebab case). One that is blank or not listed shows the plain link icon. */
const ICONS: Record<string, LucideIcon> = {
  accessibility: Accessibility,
  award: Award,
  'book-open': BookOpen,
  'file-text': FileText,
  'graduation-cap': GraduationCap,
  landmark: Landmark,
  'map-pin': MapPin,
  wrench: Wrench,
};

/** Until the pack's words are there, the site's own address names the link, never an internal ID. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function LinkIcon({ name }: { name: string | null | undefined }) {
  const Icon = (name && ICONS[name]) || Link2;
  return <Icon aria-hidden="true" size={20} />;
}

export function LinksScreen() {
  const label = useLabel();
  const app = useAppOptional();
  const rows = usePackLinks();
  const links = visibleLinks(rows ?? [], app?.pack?.manifest.state);
  const word = (key: string) => (app?.bundle?.has(key) ? app.t(key) : '');
  return (
    <main className="ll-screen" data-testid="app-shell">
      <div className="ll-toprow">
        <VoiceToggle />
      </div>
      <h1 className="ll-title">{label('ui.links_title', 'Useful links')}</h1>
      <ul className="ll-rows ll-links" data-testid="links-list">
        {links.map((link) => (
          <li key={link.link_id} className="ll-link-row" data-testid={`link-${link.link_id}`}>
            <a className="ll-link-row__name" href={link.url} target="_blank" rel="noopener noreferrer">
              <LinkIcon name={link.icon} />
              {word(link.name_key) || hostOf(link.url)}
            </a>
            <p className="ll-link-row__about">{word(link.description_key)}</p>
            <span className="ll-link-row__online">
              <ExternalLink aria-hidden="true" size={16} />
              {label('ui.links_opens_online', 'Opens online')}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
