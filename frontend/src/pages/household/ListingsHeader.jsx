import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { IconChevronLeft, IconMessage, IconChevronRight } from '../app/MarketplaceIcons';

export default function ListingsHeader({ detail = false, messages = false }) {
  const { user } = useAuth();
  const home = user?.householdId || user?.household_id ? '/dashboard' : '/household/join';
  return (
    <header className="listings-topbar">
      <nav className="listings-nav" aria-label="Navigation des foyers">
        <Link className="listings-brand" to="/household/search" aria-label="Cohabit, recherche de colocation">
          <span className="listings-brand-mark" aria-hidden="true">c<span>.</span></span>
          <span>Cohabit</span>
        </Link>
        <div className="listings-nav-actions">
          {detail && <Link className="listings-nav-link" to="/household/search"><IconChevronLeft />Tous les foyers</Link>}
          <Link className="listings-nav-link" to="/messages" aria-current={messages ? 'page' : undefined}><IconMessage />Messages</Link>
          <Link className="listings-home-link" to={home}>
            {user?.householdId || user?.household_id ? 'Mon foyer' : 'Rejoindre un foyer'}
            <IconChevronRight size={16} />
          </Link>
        </div>
      </nav>
    </header>
  );
}
