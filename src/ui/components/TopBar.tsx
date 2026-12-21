import type { ReactNode } from 'react';
import { navigate } from '../router';
import { Icon } from './Icon';

export function TopBar({
  title,
  actions,
  back = true,
  onBack = () => navigate({ name: 'library' }),
  backLabel = 'Back to Library',
}: {
  title: string;
  actions?: ReactNode;
  back?: boolean;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <header className="topbar">
      {back && (
        <button className="btn btn-icon btn-plain" onClick={onBack} aria-label={backLabel}>
          <Icon name="back" />
        </button>
      )}
      <h1 className="topbar-title">{title}</h1>
      {actions && <div className="topbar-actions">{actions}</div>}
    </header>
  );
}
