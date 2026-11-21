// Useful links (NAV-2): the official sites a student may need, from the pack on the phone, each with one line of what it is for.
// They open the site itself, which needs a network; the page says so on every link.
import { ExternalLink } from 'lucide-react';
import { useAppOptional } from '../state/AppContext';
import { usePackLinks, visibleLinks } from '../state/pack-extras';
import { useLabel } from './labels';
import { VoiceToggle } from './VoiceToggle';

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
              {word(link.name_key) || link.link_id}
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
