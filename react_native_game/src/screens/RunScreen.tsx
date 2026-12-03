import { useEffect, useMemo, useState } from 'react';

import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  lurkingGhost,
  STEPS_PER_ROOM,
} from '../engine/ghostAI';

import {
  requiredItems,
  ritualTargets,
} from '../engine/ritual';

import {
  repository,
  useGame,
} from '../store';

import { CameraFeed } from '../components/CameraFeed';

import {
  EventLog,
  GhostMeter,
  InventoryPanel,
} from '../components/Panels';

import { TimerBar } from '../components/TimerBar';
import { TypingPrompt } from '../components/TypingPrompt';

import { C, mono, T } from '../theme';

const PHASE_TEXT: Partial<Record<string, string>> = {
  decision:
    'The room is clear. Push deeper for more items — or wrap up the stream?',
  ritualPrompt:
    'Attempt the exorcism, or save the footage and go home?',
  insufficient:
    'The ritual is incomplete. You need more items.',
  saving: 'Uploading footage…',
};

// STREAM HEADER

function StreamHeader({
  title,
  viewers,
  startedAt,
  compact,
}: {
  title: string;
  viewers: number;
  startedAt: number;
  compact: boolean;
}) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 600);
    return () => clearInterval(t);
  }, []);

  const secs = startedAt
    ? Math.max(0, Math.floor((now - startedAt) / 1000))
    : 0;

  const blink = Math.floor(now / 600) % 2 === 0;

  return (
    <View
      style={[
        styles.header,
        compact && styles.headerMobile,
      ]}
    >
      <View
        style={[
          styles.dot,
          { opacity: blink ? 1 : 0.2 },
        ]}
      />

      <Text
        style={[
          T.label,
          {
            color: C.blood,
            fontWeight: 'bold',
          },
        ]}
      >
        LIVE
      </Text>

      <Text
        style={[
          T.display,
          {
            fontSize: compact ? 16 : 17,
          },
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>

      <Text
        style={[
          T.dim,
          compact && styles.headerSmallText,
        ]}
      >
        {String(Math.floor(secs / 60)).padStart(2, '0')}:
        {String(secs % 60).padStart(2, '0')}
      </Text>

      <Text
        style={[
          T.dim,
          { marginLeft: 'auto' },
          compact && styles.headerSmallText,
        ]}
      >
        👁 {viewers}
      </Text>

      <Text style={[T.label, styles.mode]}>
        {repository.mode}
      </Text>
    </View>
  );
}

// MAIN RUN SCREEN

export function RunScreen() {
  const s = useGame((st) => st);

  const { width } = useWindowDimensions();

  const wide = width >= 900;
  const compact = width < 600;

  const content = s.content!;

  const required = useMemo(
    () => requiredItems(content),
    [content],
  );

  const boss = ritualTargets(content)[0];

  const chaseGhost = s.chase
    ? content.ghosts.find(
        (g) => g.ghost_id === s.chase!.ghostId,
      ) ?? null
    : null;

  const hunting =
    !!s.chase || s.phase === 'exorcism';

  const itemsFound = Object.values(
    s.sessionInventory,
  ).reduce((a, b) => a + b, 0);

  const viewers =
    24 +
    s.playerDistance * 9 +
    s.chasesSurvived * 70 +
    itemsFound * 18 +
    Math.round(s.ghostProximity * 2.2);

  // GAME CAMERA FEED

  const feed = (
    <CameraFeed
      proximity={s.ghostProximity}
      chasing={hunting}
      atmosphere={content.place.atmosphere}
    >
      <View
        style={[
          styles.feedInner,
          compact && styles.feedInnerMobile,
        ]}
      >
        {/* ROOM INFORMATION */}

        <View style={styles.between}>
          <Text style={T.label}>
            Room {s.room + 1} · step{' '}
            {Math.min(
              s.stepInRoom + 1,
              STEPS_PER_ROOM,
            )}
            /{STEPS_PER_ROOM}
          </Text>

          <Text style={T.label}>
            {s.playerDistance} steps in
          </Text>
        </View>

        {/* CENTER MENU AND TYPING AREA */}

        <View
          style={[
            styles.center,
            compact && styles.centerMobile,
          ]}
        >
          {/* CHASE ALERT */}

          {chaseGhost && s.chase && (
            <Text
              style={[
                styles.alert,
                { color: C.blood },
              ]}
            >
              {chaseGhost.ghost_name.toUpperCase()} —{' '}
              {s.chase.escapesDone}/{s.chase.escapesNeeded}{' '}
              TO LOSE IT
            </Text>
          )}

          {/* EXORCISM ALERT */}

          {s.exorcism && (
            <Text
              style={[
                styles.alert,
                { color: C.candle },
              ]}
            >
              RITE OF BANISHMENT —{' '}
              {s.exorcism.done}/{s.exorcism.needed}
            </Text>
          )}

          {/* PHASE MESSAGE */}

          {PHASE_TEXT[s.phase] && (
            <Text
              style={[
                T.text,
                s.phase === 'decision'
                  ? styles.menuMessage
                  : styles.centerText,
                compact && styles.menuMessageMobile,
              ]}
            >
              {PHASE_TEXT[s.phase]}
            </Text>
          )}

          {/* MISSING RITUAL ITEMS */}

          {s.phase === 'insufficient' &&
            s.missing.map((m) => (
              <Text
                key={m.item_id}
                style={[
                  T.text,
                  { color: C.candle },
                ]}
              >
                {
                  content.items.find(
                    (i) => i.item_id === m.item_id,
                  )?.item_name
                }
                : {m.have}/{m.needed}
              </Text>
            ))}

          {/* TYPING PROMPT */}

          {s.prompt && (
            <TypingPrompt
              prompt={s.prompt}
              buffer={s.buffer}
              typoAt={s.typoAt}
            />
          )}

          {/* TIMER */}

          {s.prompt && <TimerBar />}
        </View>

        {/* BOTTOM INSTRUCTIONS */}

        <Text
          style={[
            T.dim,
            styles.instruction,
            compact && styles.instructionMobile,
          ]}
        >
          {s.prompt?.kind === 'choice'
            ? 'Type an option (or tap it).'
            : 'Just type. Mistakes cost time and bring them closer.'}
        </Text>
      </View>
    </CameraFeed>
  );

  // RIGHT SIDEBAR

  const sidebar = (
    <View
      style={[
        T.card,
        { gap: compact ? 16 : 22 },
      ]}
    >
      {/* GHOST METER */}

      <GhostMeter
        proximity={s.ghostProximity}
        ghost={
          chaseGhost ??
          (s.phase === 'exorcism'
            ? boss
            : lurkingGhost(content.ghosts))
        }
        chasing={hunting}
      />

      {/* TARGET INFORMATION */}

      <View style={{ gap: 4 }}>
        <Text style={T.label}>
          Target
        </Text>

        <Text style={T.text}>
          {boss?.ghost_name}
        </Text>

        <Text
          style={[
            T.dim,
            { lineHeight: 18 },
          ]}
        >
          {boss?.description}
        </Text>

        <Text style={T.dim}>
          Weakness:{' '}
          <Text style={{ color: C.candle }}>
            {boss?.weakness}
          </Text>
        </Text>
      </View>

      {/* INVENTORY */}

      <InventoryPanel
        items={content.items}
        session={s.sessionInventory}
        stash={s.userInventory}
        required={required}
      />

      {/* EVENT LOG */}

      <EventLog log={s.log} />
    </View>
  );

  // MAIN SCREEN

  return (
    <ScrollView
      contentContainerStyle={[
        styles.page,
        compact && styles.pageMobile,
      ]}
      keyboardShouldPersistTaps="always"
    >
      {/* STREAM HEADER */}

      <StreamHeader
        title={content.place.place_name}
        viewers={viewers}
        startedAt={s.sessionStartedAt}
        compact={compact}
      />

      {/* RESPONSIVE GAME LAYOUT */}

      {wide ? (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            {feed}
          </View>

          <View style={{ width: 300 }}>
            {sidebar}
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.mobileLayout,
            compact && styles.mobileLayoutCompact,
          ]}
        >
          {feed}
          {sidebar}
        </View>
      )}
    </ScrollView>
  );
}

// STYLES

const styles = StyleSheet.create({
  // MAIN PAGE

  page: {
    padding: 14,
    gap: 14,
    maxWidth: 1180,
    width: '100%',
    alignSelf: 'center',
  },

  pageMobile: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },

  // STREAM HEADER

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },

  headerMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'nowrap',
  },

  headerSmallText: {
    fontSize: 11,
  },

  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.blood,
  },

  mode: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    paddingHorizontal: 5,
    fontSize: 9,
  },

  // DESKTOP LAYOUT

  row: {
    flexDirection: 'row',
    gap: 18,
    alignItems: 'flex-start',
  },

  // MOBILE LAYOUT

  mobileLayout: {
    gap: 14,
  },

  mobileLayoutCompact: {
    gap: 14,
  },

  // CAMERA FEED CONTENT

  feedInner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    padding: 24,
    justifyContent: 'space-between',
    gap: 20,
  },

  feedInnerMobile: {
    padding: 16,
    gap: 10,
  },

  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },

  // CENTERED MENU

  center: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    paddingHorizontal: 12,
    minHeight: 0,
  },

  centerMobile: {
    flex: 1,
    gap: 12,
    paddingHorizontal: 6,
  },

  // ROOM CLEAR MESSAGE

  menuMessage: {
    fontFamily: mono,
    fontSize: 20,
    lineHeight: 30,
    textAlign: 'center',
    maxWidth: '85%',
    marginBottom: 8,
  },

  menuMessageMobile: {
    fontSize: 15,
    lineHeight: 22,
    maxWidth: '100%',
    textAlign: 'center',
    marginBottom: 4,
  },

  centerText: {
    textAlign: 'center',
    maxWidth: '90%',
  },

  // GAME ALERT

  alert: {
    fontFamily: mono,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 2,
    textAlign: 'center',
  },

  // BOTTOM INSTRUCTIONS

  instruction: {
    fontSize: 12,
    textAlign: 'center',
  },

  instructionMobile: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
