import type { Lang } from '../lib/i18n';

interface LanguageToggleProps {
  lang: Lang;
  label: string;
  onChange: (lang: Lang) => void;
}

/** Interruptor PT/EN do cabeçalho: dois botões, o ativo assinalado. */
export function LanguageToggle({ lang, label, onChange }: LanguageToggleProps) {
  return (
    <div className="lang-toggle" role="group" aria-label={label}>
      <button
        type="button"
        lang="pt-PT"
        aria-pressed={lang === 'pt'}
        onClick={() => onChange('pt')}
      >
        PT
      </button>
      <button
        type="button"
        lang="en-GB"
        aria-pressed={lang === 'en'}
        onClick={() => onChange('en')}
      >
        EN
      </button>
    </div>
  );
}
