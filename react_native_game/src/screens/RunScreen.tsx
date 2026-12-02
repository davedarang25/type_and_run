import { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { lurkingGhost, STEPS_PER_ROOM } from '../engine/ghostAI';
import { requiredItems, ritualTargets } from '../engine/ritual';
import { repository, useGame } from '../store';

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

function StreamHeader({
  title,
  viewers,
  startedAt,
}: {
  title: string;
  viewers: number;
  startedAt: number;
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
    <View style={styles.header}>
      <View
        style={[
          styles.dot,
          { opacity: blink ? 1 : 0.2 },
        ]}
      />

      <Text
        style={[
          T.label,
          { color: C.blood, fontWeight: 'bold' },
        ]}
      >
        LIVE
      </Text>

      <Text
        style={[T.display, { fontSize: 17 }]}
        numberOfLines={1}
      >
        {title}
      </Text>

      <Text style={T.dim}>
        {String(Math.floor(secs / 60)).padStart(2, '0')}:
        {String(secs % 60).padStart(2, '0')}
      </Text>

      <Text style={[T.dim, { marginLeft: 'auto' }]}>
        👁 {viewers}
      </Text>

      <Text style={[T.label, styles.mode]}>
        {repository.mode}
      </Text>
    </View>
  );
}

export function RunScreen() {
  const s = useGame((st) => st);

  const { width } = useWindowDimensions();
  const wide = width >= 900;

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

  const hunting = !!s.chase || s.phase === 'exorcism';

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
      <View style={styles.feedInner}>

        {/* ROOM INFORMATION */}
        <View style={styles.between}>
          <Text style={T.label}>
            Room {s.room + 1} · step{' '}
            {Math.min(s.stepInRoom + 1, STEPS_PER_ROOM)}
            /{STEPS_PER_ROOM}
          </Text>

          <Text style={T.label}>
            {s.playerDistance} steps in
          </Text>
        </View>

        {/* CENTER MENU AND TYPING AREA */}
        <View style={styles.center}>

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

        {/* INSTRUCTIONS */}
        <Text
          style={[
            T.dim,
            styles.instruction,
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
    <View style={[T.card, { gap: 22 }]}>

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

      <View style={{ gap: 4 }}>
        <Text style={T.label}>Target</Text>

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

      <InventoryPanel
        items={content.items}
        session={s.sessionInventory}
        stash={s.userInventory}
        required={required}
      />

      <EventLog log={s.log} />

    </View>
  );

  // MAIN SCREEN
  return (
    <ScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="always"
    >
      <StreamHeader
        title={content.place.place_name}
        viewers={viewers}
        startedAt={s.sessionStartedAt}
      />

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
        <View style={{ gap: 14 }}>
          {feed}
          {sidebar}
        </View>
      )}
    </ScrollView>
  );
}

// STYLES
const styles = StyleSheet.create({

  page: {
    padding: 14,
    gap: 14,
    maxWidth: 1180,
    width: '100%',
    alignSelf: 'center',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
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

  row: {
    flexDirection: 'row',
    gap: 18,
    alignItems: 'flex-start',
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

  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  // CENTERED MENU
  center: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    paddingHorizontal: 12,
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

});
