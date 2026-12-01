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
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short' });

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
    <section id="chat-group-info" className="chat-group-info" aria-label="Group info">
      <h3>{name}</h3>
      {error && <p role="alert">Could not load household members.</p>}
      {!members && !error && <p role="status">Loading members…</p>}
      {members && (
        <>
          <p>{members.length} {members.length === 1 ? 'member' : 'members'}</p>
          <ul className="chat-group-members">
            {members.map((member) => (
              <li key={member.id}>
                <HouseholdMemberAvatar member={member} size="sm" />
                <div>
                  <strong>{member.name}{member.id === userId && ' (you)'}</strong>
                  <small>{member.administrator ? 'Household manager' : 'Member'}</small>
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
      if (!signal.aborted) setLoadError('Could not refresh the conversation.');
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
      setActionError('Could not load earlier messages.');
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
        setActionError('This listing can no longer be attached to the message.');
        return;
      }
      if (!response.ok) throw new Error();
      setDraft('');
      followLatest.current = true;
      setRefresh((previous) => previous + 1);
    } catch {
      setActionError('The message could not be sent. Try again.');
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
            <h2>{group ? 'Household chat' : conversation?.otherName || 'Conversation'}</h2>
            {conversation && <p>{conversation.householdName}</p>}
          </div>
        </div>
        {group && (
          <button type="button" className="app-btn app-btn-ghost app-btn-sm"
            aria-expanded={showGroupInfo} aria-controls={showGroupInfo ? 'chat-group-info' : undefined}
            onClick={() => setShowGroupInfo((open) => !open)}>
            <IconOther size={17} /><span>{showGroupInfo ? 'Close group info' : 'Group info'}</span>
          </button>
        )}
      </header>
      {!group && conversation?.listingHouseholdId && (
        <Link className="chat-listing-link" to={`/household/search/${conversation.listingHouseholdId}`}>
          <span className="chat-listing-title"><span className="chat-listing-icon" aria-hidden="true"><IconGrid size={19} /></span>
            <span><small>Household listing</small><strong>{conversation.householdName}</strong></span>
          </span>
          <span className="chat-listing-link-action">View listing <IconChevronRight size={18} /></span>
        </Link>
      )}
      {showGroupInfo && <GroupInfo endpoint={endpoint} name={conversation.householdName} userId={userId} />}
      {loadError && <p role="alert" className="form-error">{loadError}</p>}
      <div className="chat-history" ref={pane} onScroll={(event) => {
        const element = event.currentTarget;
        followLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
      }}>
        {hasOlder && <AppButton variant="ghost" size="sm" onClick={loadOlder} disabled={loadingOlder}>Earlier messages</AppButton>}
        {!messages && !loadError && <p role="status">Loading…</p>}
        {messages?.length === 0 && <div className="chat-first-message"><IconMessage size={28} /><p>Send the first message.</p></div>}
        <ol className="chat-bubbles" aria-label="Message history">
          {messages?.map((message) => (
            <li key={message.id} className={message.senderId === userId ? 'chat-mine' : ''}>
              {group && <strong className="chat-sender">{message.senderId === userId ? 'Vous' : message.senderName}</strong>}
              {message.article && (
                <div className="chat-article">
                  <span className="chat-article-label">Marketplace listing</span>
                  {message.article.listed ? (
                    <>
                      <Link to={`/marketplace?article=${message.article.id}`}>{message.article.title}</Link>
                      <button className="chat-article-action" type="button" disabled={sending}
                        onClick={() => chooseArticle(message.article.id)}>
                        Reply about this listing
                      </button>
                    </>
                  ) : (
                    <>
                      <strong>{message.article.title}</strong>
                      <span>Listing unavailable</span>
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
                <span className="chat-article-label">Attached listing</span>
                {attachment ? (
                  <Link to={`/marketplace?article=${attachment.id}`}>{attachment.title}</Link>
                ) : articleLoaded || !validArticle ? (
                  <span role="alert">Listing unavailable</span>
                ) : (
                  <span role="status">Loading listing…</span>
                )}
              </div>
              <button type="button" className="chat-article-action" onClick={() => chooseArticle(null)} disabled={sending}>
                Remove listing
              </button>
            </div>
          )}
          <div className="chat-compose">
            <textarea ref={composer} className="app-form-textarea" rows={2} aria-label="Your message" placeholder="Write your message…"
              maxLength={2000} value={draft} disabled={sending} onChange={(event) => setDraft(event.target.value)} />
            <button className="chat-send-button" type="submit" aria-label="Send message"
              disabled={sending || !draft.trim() || Boolean(articleId && !attachment)}>
              <span>{sending ? 'Sending…' : 'Send'}</span><IconChevronRight size={22} />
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
            <span className="messages-unread" aria-label={`${conversation.unread} unread`}>{conversation.unread}</span>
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
      <div className="messages-heading"><h1>Messages<span>.</span></h1><p>Private conversations and household chat.</p></div>
      <div className={`messages-layout${id ? ' messages-layout-open' : ''}`}>
        <aside className="messages-inbox" aria-label="Inbox">
          <div className="messages-inbox-heading"><h2>Conversations</h2><IconMessage size={19} /></div>
          {error && <p role="alert">Could not refresh your inbox.</p>}
          {roomError && <p role="alert">Could not refresh the household chat.</p>}
          {!inbox && !error && <p role="status">Loading…</p>}
          {inbox?.length === 0 && room === null && <p>Your conversations will appear here.</p>}
          {room && <InboxItem to="/messages/foyer" title="Household chat" conversation={room}
            selected={group} fallback="Start a conversation" group />}
          {inbox?.map((conversation) => (
            <InboxItem key={conversation.id} to={`/messages/${conversation.id}`} title={conversation.otherName}
              conversation={conversation} selected={!group && conversation.id === selected?.id}
              fallback="New conversation" />
          ))}
        </aside>
        {id ? (
          <div className="messages-active">
            <Link className="messages-back" to="/messages"><IconChevronLeft size={17} />All conversations</Link>
            {group && !room ? (
              <p className="messages-room-status" role="status">
                {roomError ? 'Could not load the household chat.' : room === null
                  ? 'This chat is for current household members.' : 'Loading household chat…'}
              </p>
            ) : (
              <Thread key={`${userId}/${endpoint}`} endpoint={endpoint} userId={userId}
                conversation={selected} group={group} />
            )}
          </div>
        ) : (
          <div className="messages-empty">
            <span className="messages-empty-icon"><IconMessage size={40} /></span>
            <h2>Start a conversation</h2>
            <p>Select a conversation or find your next household.</p>
            <Link to="/household/search">Explore households<IconChevronRight size={18} /></Link>
          </div>
        )}
      </div>
    </main>
  );
}
