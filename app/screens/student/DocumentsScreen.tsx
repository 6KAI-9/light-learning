// "My Documents" (DOCS-1, row 61): the documents the student's matches ask for, with Have it / Don't have it, how many matches need
// each, where to get it, and a "biggest unlock" card for the one missing document that would turn the most matches Eligible.
// What the student taps is the same stored answer as the checklist tick on an opportunity, so the two always agree.
import { ExternalLink, FileText, KeyRound } from 'lucide-react';
import { useMemo } from 'react';
import { useLabel } from '../shell/labels';
import { useApp } from '../state/AppContext';
import { buildWallet, type WalletDocument } from '../state/doc-wallet';
import { setDocumentHeld } from '../state/profile-state';
import { Frame, SpeakerButton, useSpeakOnShow } from './common';
import { WhatIfDocument } from './WhatIf';

function DocumentCard({ item }: { item: WalletDocument }) {
  const { t, bundle, update } = useApp();
  const label = useLabel();
  const choose = (held: boolean) => void update((state, now) => setDocumentHeld(state, item.document_id, held, now));
  const where = bundle?.has(item.where_key) ? t(item.where_key) : '';
  return (
    <li className="ll-card ll-docs__item" data-testid={`doc-${item.document_id}`} data-have={item.have} data-needed-by={item.needed_by.length}>
      <h2 className="ll-docs__name">
        <FileText aria-hidden="true" size={20} />
        {t(item.name_key)}
      </h2>
      <p className="ll-docs__needed" data-testid={`doc-count-${item.document_id}`}>
        {label('ui.docs_needed_by', 'Needed for {count} opportunities', { count: item.needed_by.length })}
      </p>
      <div className="ll-docs__choice" role="group" aria-label={t(item.name_key)}>
        <button type="button" className="ll-docs__btn" aria-pressed={item.have === 'yes'} data-testid={`doc-have-${item.document_id}`} onClick={() => choose(true)}>
          {label('ui.docs_have', 'I have it')}
        </button>
        <button type="button" className="ll-docs__btn" aria-pressed={item.have === 'no'} data-testid={`doc-dont-have-${item.document_id}`} onClick={() => choose(false)}>
          {label('ui.docs_dont_have', 'I do not have it')}
        </button>
      </div>
      {item.have !== 'yes' && <WhatIfDocument documentId={item.document_id} />}
      {where && (
        <div className="ll-docs__where">
          <p data-testid={`doc-where-${item.document_id}`}>{where}</p>
          <SpeakerButton itemKey={item.where_key} testId={`play-doc-where-${item.document_id}`} />
        </div>
      )}
      {item.source_url && (
        <a className="ll-link ll-docs__link" href={item.source_url} target="_blank" rel="noopener noreferrer" data-testid={`doc-source-${item.document_id}`}>
          <ExternalLink aria-hidden="true" size={16} />
          {label('ui.official_source', 'Official source')}
        </a>
      )}
    </li>
  );
}

export function DocumentsScreen() {
  const { session, pack, now, t } = useApp();
  const label = useLabel();
  const input = session?.state.input;
  const wallet = useMemo(() => (input && pack ? buildWallet(input, pack, now()) : null), [input, pack]);
  useSpeakOnShow('ui.docs_title');
  if (!wallet) return <Frame showBack>{null}</Frame>;
  const card = wallet.biggestUnlock;
  const unlockValues = card ? { document: t(wallet.documents.find((item) => item.document_id === card.document_id)?.name_key ?? ''), count: card.count } : undefined;
  return (
    <Frame showBack>
      <div className="ll-ask">
        <h1 className="ll-prompt" data-testid="docs-title">
          {label('ui.docs_title', 'My documents')}
        </h1>
        <SpeakerButton itemKey="ui.docs_title" testId="replay-prompt" large />
      </div>
      {card && unlockValues && (
        <section className="ll-card ll-docs__unlock" data-testid="biggest-unlock" data-document={card.document_id} data-count={card.count}>
          <div className="ll-docs__unlock-row">
            <KeyRound aria-hidden="true" size={22} />
            <p className="ll-docs__unlock-line" data-testid="biggest-unlock-text">
              {label('ui.docs_biggest', 'Get your {document}: it unlocks {count} opportunities.', unlockValues)}
            </p>
            <SpeakerButton itemKey="ui.docs_biggest" values={unlockValues} testId="play-biggest-unlock" />
          </div>
        </section>
      )}
      {wallet.documents.length === 0 ? (
        <p className="ll-note" data-testid="docs-empty">
          {label('ui.docs_empty', 'No documents yet. Answer a few questions first.')}
        </p>
      ) : (
        <ul className="ll-docs" data-testid="docs-list">
          {wallet.documents.map((item) => (
            <DocumentCard key={item.document_id} item={item} />
          ))}
        </ul>
      )}
    </Frame>
  );
}
