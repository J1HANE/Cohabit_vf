import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { AppButton, HouseholdMemberAvatar } from '../../components/shared/SharedComponents';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../services/api';
import { IconChevronRight, IconChevronLeft, IconMessage, IconGrid, IconOther } from '../app/MarketplaceIcons';
import ListingsHeader from './ListingsHeader';
import './HouseholdListings.css';
import './Messages.css';

const API = '/api/conversations';
const PAGE_SIZE = 50;
const REFRESH_MS = 4000;
const dateFormat = new Intl.DateTimeFormat('fr', { dateStyle: 'short', timeStyle: 'short' });

async function readJson(url, signal) {
  const response = await apiFetch(url, { signal, cache: 'no-store' });
  if (response.status === 204) return null;
  if (!response.ok) throw new Error();
  return response.json();
}

function poll(refresh) {
  const controller = new AbortController();
  let timer;
  async function tick() {
    if (controller.signal.aborted) return;
    await refresh(controller.signal);
    if (!controller.signal.aborted) timer = setTimeout(tick, REFRESH_MS);
  }
  tick();
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}

function GroupInfo({ endpoint, name, userId }) {
  const [members, setMembers] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    readJson(`${endpoint}/members`, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setMembers(list);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [endpoint]);

  return (
    <section id="chat-group-info" className="chat-group-info" aria-label="Infos du groupe">
      <h3>{name}</h3>
      {error && <p role="alert">Impossible de charger les membres du foyer.</p>}
      {!members && !error && <p role="status">Chargement des membres…</p>}
      {members && (
        <>
          <p>{members.length} {members.length === 1 ? 'membre' : 'membres'}</p>
          <ul className="chat-group-members">
            {members.map((member) => (
              <li key={member.id}>
                <HouseholdMemberAvatar member={member} size="sm" />
                <div>
                  <strong>{member.name}{member.id === userId && ' (vous)'}</strong>
                  <small>{member.administrator ? 'Responsable du foyer' : 'Membre'}</small>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Thread({ endpoint, userId, conversation, group }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const articleId = group ? null : searchParams.get('article');
  const [articleResult, setArticleResult] = useState(null);
  const [messages, setMessages] = useState(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const newest = useRef(null);
  const unreadThrough = useRef(0);
  const markedThrough = useRef(0);
  const pane = useRef(null);
  const composer = useRef(null);
  const followLatest = useRef(true);
  const [refresh, setRefresh] = useState(0);
  const url = `${endpoint}/messages`;
  const validArticle = /^[1-9]\d*$/.test(articleId || '');
  const articleLoaded = articleResult?.requestedId === articleId;
  const attachment = articleLoaded ? articleResult.item : null;

  useEffect(() => {
    if (!validArticle) return;
    const controller = new AbortController();
    readJson(`/api/marketplace/${articleId}`, controller.signal)
      .then((item) => {
        if (!controller.signal.aborted) setArticleResult({ requestedId: articleId, item });
      })
      .catch(() => {
        if (!controller.signal.aborted) setArticleResult({ requestedId: articleId, item: null });
      });
    return () => controller.abort();
  }, [articleId, validArticle]);

  function chooseArticle(id) {
    setActionError('');
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      if (id) next.set('article', id);
      else next.delete('article');
      return next;
    }, { replace: true });
    composer.current?.focus();
  }

  useEffect(() => poll(async (signal) => {
    try {
      const initial = newest.current === null;
      const page = await readJson(initial ? url : `${url}?after=${newest.current}`, signal);
      if (signal.aborted) return;
      if (initial) setHasOlder(page.length === PAGE_SIZE);
      const ordered = initial ? page.reverse() : page;
      if (initial || ordered.length > 0) {
        newest.current = ordered.at(-1)?.id ?? 0;
        for (const message of ordered) {
          if (group || message.senderId !== userId) unreadThrough.current = message.id;
        }
        setMessages((previous) => [...(previous || []), ...ordered]);
      }
      setLoadError('');
      if (document.visibilityState === 'visible' && unreadThrough.current > markedThrough.current) {
        const through = unreadThrough.current;
        const response = await apiFetch(`${endpoint}/read/${through}`, { method: 'PUT', signal });
        if (response.ok) markedThrough.current = through;
      }
    } catch {
      if (!signal.aborted) setLoadError('Impossible d’actualiser la conversation.');
    }
  }), [endpoint, group, refresh, url, userId]);

  useEffect(() => {
    if (pane.current && followLatest.current) pane.current.scrollTop = pane.current.scrollHeight;
  }, [messages]);

  async function loadOlder() {
    setLoadingOlder(true);
    setActionError('');
    followLatest.current = false;
    try {
      const older = await readJson(`${url}?before=${messages[0].id}`);
      setHasOlder(older.length === PAGE_SIZE);
      setMessages((previous) => [...older.reverse(), ...previous]);
    } catch {
      setActionError('Impossible de charger les messages précédents.');
    } finally {
      setLoadingOlder(false);
    }
  }

  async function send(event) {
    event.preventDefault();
    if (!draft.trim() || sending || (articleId && !attachment)) return;
    setSending(true);
    setActionError('');
    try {
      const response = await apiFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft.trim(), ...(attachment && { marketplaceItemId: attachment.id }) }),
      });
      if (attachment && response.status === 400) {
        setActionError('Cette annonce ne peut plus être jointe au message.');
        return;
      }
      if (!response.ok) throw new Error();
      setDraft('');
      followLatest.current = true;
      setRefresh((previous) => previous + 1);
    } catch {
      setActionError('Le message n’a pas pu être envoyé. Réessayez.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="chat-thread" aria-label="Conversation">
      <header className="chat-thread-header">
        <div className="chat-thread-identity">
          <span className={`chat-avatar${group ? ' chat-avatar-group' : ''}`} aria-hidden="true">
            {group ? <IconGrid size={20} /> : conversation?.otherName?.slice(0, 1).toUpperCase() || <IconMessage />}
          </span>
          <div>
            <h2>{group ? 'Chat du foyer' : conversation?.otherName || 'Conversation'}</h2>
            {conversation && <p>{conversation.householdName}</p>}
          </div>
        </div>
        {group && (
          <button type="button" className="app-btn app-btn-ghost app-btn-sm"
            aria-expanded={showGroupInfo} aria-controls={showGroupInfo ? 'chat-group-info' : undefined}
            onClick={() => setShowGroupInfo((open) => !open)}>
            <IconOther size={17} /><span>{showGroupInfo ? 'Fermer les infos' : 'Infos du groupe'}</span>
          </button>
        )}
      </header>
      {!group && conversation?.listingHouseholdId && (
        <Link className="chat-listing-link" to={`/household/search/${conversation.listingHouseholdId}`}>
          <span className="chat-listing-title"><span className="chat-listing-icon" aria-hidden="true"><IconGrid size={19} /></span>
            <span><small>Annonce du foyer</small><strong>{conversation.householdName}</strong></span>
          </span>
          <span className="chat-listing-link-action">Voir l’annonce <IconChevronRight size={18} /></span>
        </Link>
      )}
      {showGroupInfo && <GroupInfo endpoint={endpoint} name={conversation.householdName} userId={userId} />}
      {loadError && <p role="alert" className="form-error">{loadError}</p>}
      <div className="chat-history" ref={pane} onScroll={(event) => {
        const element = event.currentTarget;
        followLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
      }}>
        {hasOlder && <AppButton variant="ghost" size="sm" onClick={loadOlder} disabled={loadingOlder}>Messages précédents</AppButton>}
        {!messages && !loadError && <p role="status">Chargement…</p>}
        {messages?.length === 0 && <div className="chat-first-message"><IconMessage size={28} /><p>Envoyez le premier message.</p></div>}
        <ol className="chat-bubbles" aria-label="Historique des messages">
          {messages?.map((message) => (
            <li key={message.id} className={message.senderId === userId ? 'chat-mine' : ''}>
              {group && <strong className="chat-sender">{message.senderId === userId ? 'Vous' : message.senderName}</strong>}
              {message.article && (
                <div className="chat-article">
                  <span className="chat-article-label">Annonce Marketplace</span>
                  {message.article.listed ? (
                    <>
                      <Link to={`/marketplace?article=${message.article.id}`}>{message.article.title}</Link>
                      <button className="chat-article-action" type="button" disabled={sending}
                        onClick={() => chooseArticle(message.article.id)}>
                        Répondre à propos de cette annonce
                      </button>
                    </>
                  ) : (
                    <>
                      <strong>{message.article.title}</strong>
                      <span>Annonce indisponible</span>
                    </>
                  )}
                </div>
              )}
              <p>{message.body}</p>
              <time dateTime={message.sentAt}>{dateFormat.format(new Date(message.sentAt))}</time>
            </li>
          ))}
        </ol>
      </div>
      {actionError && <p role="alert" className="form-error">{actionError}</p>}
      {messages && (
        <form className="chat-composer" onSubmit={send}>
          {articleId && (
            <div className="chat-article chat-article-preview">
              <div>
                <span className="chat-article-label">Annonce jointe</span>
                {attachment ? (
                  <Link to={`/marketplace?article=${attachment.id}`}>{attachment.title}</Link>
                ) : articleLoaded || !validArticle ? (
                  <span role="alert">Annonce indisponible</span>
                ) : (
                  <span role="status">Chargement de l’annonce…</span>
                )}
              </div>
              <button type="button" className="chat-article-action" onClick={() => chooseArticle(null)} disabled={sending}>
                Retirer l’annonce
              </button>
            </div>
          )}
          <div className="chat-compose">
            <textarea ref={composer} className="app-form-textarea" rows={2} aria-label="Votre message" placeholder="Écrivez votre message…"
              maxLength={2000} value={draft} disabled={sending} onChange={(event) => setDraft(event.target.value)} />
            <button className="chat-send-button" type="submit" aria-label="Envoyer le message"
              disabled={sending || !draft.trim() || Boolean(articleId && !attachment)}>
              <span>{sending ? 'Envoi…' : 'Envoyer'}</span><IconChevronRight size={22} />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function InboxItem({ to, title, conversation, selected, fallback, group = false }) {
  return (
    <Link to={to} aria-current={selected ? 'page' : undefined} className="messages-inbox-item">
      <span className={`chat-avatar${group ? ' chat-avatar-group' : ''}`} aria-hidden="true">
        {group ? <IconGrid size={19} /> : title.slice(0, 1).toUpperCase()}
      </span>
      <span className="messages-inbox-copy">
        <span className="messages-inbox-title">
          <strong>{title}</strong>
          {conversation.unread > 0 && (
            <span className="messages-unread" aria-label={`${conversation.unread} non lus`}>{conversation.unread}</span>
          )}
        </span>
        <small>{conversation.householdName}</small>
        <span className="messages-preview">
          {conversation.lastArticleTitle && <strong>{conversation.lastArticleTitle} · </strong>}
          {conversation.lastMessage || fallback}
        </span>
      </span>
    </Link>
  );
}

export default function Messages() {
  const { user, loading } = useAuth();
  const { id } = useParams();
  const [inbox, setInbox] = useState(null);
  const [room, setRoom] = useState(undefined);
  const [error, setError] = useState(false);
  const [roomError, setRoomError] = useState(false);
  const userId = Number(user?.id);

  useEffect(() => {
    if (!userId) return;
    return poll(async (signal) => {
      const [inboxResult, roomResult] = await Promise.allSettled([
        readJson(API, signal),
        readJson(`${API}/household`, signal),
      ]);
      if (signal.aborted) return;
      setError(inboxResult.status === 'rejected');
      setRoomError(roomResult.status === 'rejected');
      if (inboxResult.status === 'fulfilled') setInbox(inboxResult.value);
      if (roomResult.status === 'fulfilled') setRoom(roomResult.value);
    });
  }, [userId]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const group = id === 'foyer';
  const selected = group ? room : inbox?.find((conversation) => String(conversation.id) === id);
  const endpoint = group ? `${API}/household/${room?.householdId}` : `${API}/${id}`;

  return (
    <main className="household-listings messages-page">
      <ListingsHeader detail messages />
      <div className="messages-heading"><h1>Messages<span>.</span></h1><p>Vos échanges, votre foyer.</p></div>
      <div className={`messages-layout${id ? ' messages-layout-open' : ''}`}>
        <aside className="messages-inbox" aria-label="Boîte de réception">
          <div className="messages-inbox-heading"><h2>Conversations</h2><IconMessage size={19} /></div>
          {error && <p role="alert">Impossible d’actualiser la boîte de réception.</p>}
          {roomError && <p role="alert">Impossible d’actualiser le chat du foyer.</p>}
          {!inbox && !error && <p role="status">Chargement…</p>}
          {inbox?.length === 0 && room === null && <p>Vos conversations apparaîtront ici.</p>}
          {room && <InboxItem to="/messages/foyer" title="Chat du foyer" conversation={room}
            selected={group} fallback="Commencer la discussion" group />}
          {inbox?.map((conversation) => (
            <InboxItem key={conversation.id} to={`/messages/${conversation.id}`} title={conversation.otherName}
              conversation={conversation} selected={!group && conversation.id === selected?.id}
              fallback="Nouvelle conversation" />
          ))}
        </aside>
        {id ? (
          <div className="messages-active">
            <Link className="messages-back" to="/messages"><IconChevronLeft size={17} />Toutes les conversations</Link>
            {group && !room ? (
              <p className="messages-room-status" role="status">
                {roomError ? 'Impossible de charger le chat du foyer.' : room === null
                  ? 'Ce salon est réservé aux membres du foyer.' : 'Chargement du chat du foyer…'}
              </p>
            ) : (
              <Thread key={`${userId}/${endpoint}`} endpoint={endpoint} userId={userId}
                conversation={selected} group={group} />
            )}
          </div>
        ) : (
          <div className="messages-empty">
            <span className="messages-empty-icon"><IconMessage size={40} /></span>
            <h2>La conversation commence ici</h2>
            <p>Sélectionnez un échange ou trouvez votre prochain foyer.</p>
            <Link to="/household/search">Explorer les foyers<IconChevronRight size={18} /></Link>
          </div>
        )}
      </div>
    </main>
  );
}
