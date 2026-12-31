import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useChat, type DobbyChart, type DobbyReply } from '@/lib/api';
import { Button, buttonVariants, Card, cn, Input, PageHeader } from '@/components/ui';
import { DobbyStill } from '@/components/Dobby';
import { PeakLine } from '@/components/PeakLine';

// three.js is large, so it loads after the page. Until then, or without internet, a picture of him is shown.
const Lazy3D = lazy(() => import('@/components/Dobby3D').catch(() => ({ default: DobbyStill })));
const Dobby3D = (props: ComponentProps<typeof Lazy3D>) => (
  <Suspense fallback={<DobbyStill className={props.className} />}>
    <Lazy3D {...props} />
  </Suspense>
);

const IDEAS = ['How do I start a set?', 'Why are my reps not counted?', 'Show my form score as a chart', 'How is my week going?'];

const SCREENS: Record<NonNullable<DobbyReply['screen']>, { to: string; label: string }> = {
  today: { to: '/', label: 'Open now' },
  exercises: { to: '/workouts', label: 'Open Exercises' },
  progress: { to: '/progress', label: 'Open Progress' },
  coach: { to: '/coach', label: 'Set up a set' },
  profile: { to: '/profile', label: 'Open Profile' },
  gyms: { to: '/gyms', label: 'Find a gym' },
};

export default function DobbyPage() {
  const { messages, thinking, error, send, retry, clear } = useChat();
  const [draft, setDraft] = useState('');
  const navigate = useNavigate();
  const { key } = useLocation();
  const newest = useRef<HTMLLIElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const dobby = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [endHidden, setEndHidden] = useState(false);
  const chatting = messages.length > 0;

  useEffect(() => {
    if (!chatting) return;
    const seen = new IntersectionObserver(([e]) => setEndHidden(!e.isIntersecting));
    seen.observe(end.current!);
    return () => {
      seen.disconnect();
      setEndHidden(false);
    };
  }, [chatting]);

  // There is one Dobby. He glides to the newest answer, and follows it when the rows above change height.
  useLayoutEffect(() => {
    if (!list.current) return;
    const place = () => {
      const spot = [...list.current!.querySelectorAll<HTMLElement>('[data-answer]')].at(-1);
      dobby.current!.hidden = !spot;
      if (spot) dobby.current!.style.transform = `translateY(${spot.offsetTop}px)`;
    };
    place();
    const resized = new ResizeObserver(place);
    resized.observe(list.current);
    return () => resized.disconnect();
  }, [messages, thinking, error]);

  // Show a new answer from its first line, also when it is longer than the screen.
  useEffect(() => {
    newest.current?.scrollIntoView({ block: messages.at(-1)?.role === 'user' ? 'end' : 'start' });
  }, [messages, thinking, error]);

  const ask = (text: string) => {
    if (!text.trim() || thinking) return;
    send(text.trim());
    setDraft('');
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        title="Dobby"
        subtitle="Meet your gym buddy"
        back={{ label: 'Back', onClick: () => (key === 'default' ? navigate('/') : navigate(-1)) }}
        right={
          messages.length > 0 && !thinking ? (
            <Button variant="ghost" size="sm" onClick={clear}>
              New chat
            </Button>
          ) : undefined
        }
      />

      {messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <Dobby3D className="h-40 w-48" />
          <h2 className="mt-3 text-xl font-bold">
            <Greeting />
          </h2>
          <p className="mt-1 text-[15px] text-muted">Ask about the app, an exercise or your workouts.</p>
          <div className="mt-5 flex w-full flex-col gap-2">
            {IDEAS.map((idea) => (
              <Button key={idea} variant="secondary" className="justify-start text-left font-semibold" onClick={() => ask(idea)}>
                {idea}
              </Button>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted">
            Your question and saved sets are sent to Google Gemini, which may use them to improve its products. Your name, photo and video are not sent. Chats are not saved, but Dobby remembers short facts you tell him, such as your goal. You can delete them in Profile. Do not type private details. For adults only.
          </p>
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col">
          <div ref={dobby} className="absolute left-0 top-0 transition-transform duration-700 ease-in-out motion-reduce:transition-none">
            <Dobby3D mood={thinking ? 'thinking' : error ? 'sad' : 'normal'} className="h-12 w-14" />
          </div>
          <ol ref={list} role="log" aria-label="Chat with Dobby" className="flex flex-1 flex-col gap-4">
            {/* The waiting answer has the key of the real one, so that one knows it was waited for and types itself out. */}
            {(thinking ? [...messages, null] : messages).map((m, i, all) => (
              <li key={i} ref={i === all.length - 1 && (thinking || !error) ? newest : undefined} data-answer={m?.role === 'user' ? undefined : ''} className="scroll-mb-28 scroll-mt-4">
                {m?.role === 'user' ? (
                  <p className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-[18px] bg-selected px-4 py-2.5 [overflow-wrap:anywhere]">{m.text}</p>
                ) : (
                  <Answer reply={m} live={i === all.length - 1} />
                )}
              </li>
            ))}
            {error && !thinking && (
              <li ref={newest} data-answer="" role="alert" className="ml-[68px] scroll-mb-28 rounded-xl bg-danger-soft px-4 py-3 text-[15px] text-danger">
                {error.message}
                <Button variant="secondary" size="sm" className="mt-3 flex" onClick={retry}>
                  Try again
                </Button>
              </li>
            )}
          </ol>
          <div ref={end} className="h-px" />
        </div>
      )}

      <form
        className={cn('pb-safe sticky bottom-0 -mx-[18px] -mb-5 flex gap-2 bg-bg px-[18px] pt-3', key !== 'default' && 'after-nav')}
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        {endHidden && (
          <button
            type="button"
            aria-label="Go to the end of the chat"
            onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
            className="glass absolute -top-12 right-[22px] flex h-11 w-11 items-center justify-center rounded-full"
          >
            <ArrowDown aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
        <Input aria-label="Ask Dobby" placeholder="Ask Dobby" maxLength={500} enterKeyHint="send" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button type="submit" size="icon" className="h-[52px] w-[52px] shrink-0" aria-label="Send" disabled={!draft.trim() || thinking}>
          <ArrowUp aria-hidden="true" className="h-6 w-6" />
        </Button>
      </form>
    </div>
  );
}

/** Dobby's answer, or three dots while there is none yet. The space on the left is for Dobby. */
function Answer({ reply, live }: { reply: DobbyReply | null; live: boolean }) {
  const [waited] = useState(!reply);
  return (
    <div className="flex min-h-12 pl-[68px]">
      {reply ? (
        <Reply reply={reply} typing={waited && live} />
      ) : (
        <p className="dots flex items-center gap-1.5">
          {[1, 2, 3].map((n) => (
            <span key={n} className="h-2 w-2 rounded-full bg-lime" />
          ))}
          <b className="sr-only">Dobby is thinking</b>
        </p>
      )}
    </div>
  );
}

/** Types `text` out when `typing`, one step every `ms`, in at most 200 steps. */
function useTyped(text: string, typing: boolean, ms: number) {
  const letters = [...text];
  const [typed, setTyped] = useState(0);
  const done = !typing || typed >= letters.length || matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setTyped((n) => n + Math.max(1, Math.ceil(letters.length / 200))), ms);
    return () => clearInterval(timer);
  }, [done, letters.length, ms]);

  const shown = done ? (
    text
  ) : (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {letters.slice(0, typed).join('')}
        {/* The rest already takes its space, so no word jumps to the next line while it is typed. */}
        <span className="invisible">{letters.slice(typed).join('')}</span>
      </span>
    </>
  );
  return { done, shown };
}

const Greeting = () => useTyped('What can I help you with?', true, 45).shown;

/** The text first, then the charts and the button. */
function Reply({ reply, typing }: { reply: DobbyReply; typing: boolean }) {
  const screen = reply.screen && SCREENS[reply.screen];
  const { done, shown } = useTyped(reply.text, typing, 20);
  return (
    <div className="min-w-0 flex-1 space-y-3">
      <p className="whitespace-pre-line pt-3 [overflow-wrap:anywhere]">{shown}</p>
      {done && (
        <>
          {reply.charts.map((c, i) => (
            <ChartCard key={i} chart={c} />
          ))}
          {screen && (
            <Link to={screen.to} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              {screen.label}
            </Link>
          )}
          {reply.agents.length > 1 && <p className="text-sm text-muted">Worked on by {reply.agents.join(', ')}</p>}
        </>
      )}
    </div>
  );
}

function ChartCard({ chart: { kind, title, unit, points } }: { chart: DobbyChart }) {
  const top = Math.max(...points.map((p) => p.value), 1);
  const suffix = unit && ` ${unit}`;
  return (
    <Card>
      <h3 className="font-bold leading-snug">{title}</h3>
      {kind === 'line' ? (
        <>
          <PeakLine name={title} values={points.map((p) => p.value)} unit={suffix} minRange={unit ? 10 : 30} />
          <p className="flex justify-between text-sm text-muted">
            <span>{points[0].label}</span>
            <span>{points.at(-1)!.label}</span>
          </p>
        </>
      ) : (
        <ul className="mt-3 space-y-3 text-[15px]">
          {points.map((p) => (
            <li key={p.label}>
              <p className="flex justify-between gap-3">
                <span className="text-muted">{p.label}</span>
                <span className="shrink-0 font-bold tabular-nums">
                  {p.value.toLocaleString()}
                  {suffix}
                </span>
              </p>
              <div className="mt-1 h-2 rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-lime" style={{ width: `${(p.value / top) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
