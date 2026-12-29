import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { ArrowRight, Bike, Clock, MapPin, Navigation, Phone, Store, Wallet } from 'lucide-react-native';
import { api, ApiError, drivesFor, isDriver, message, useSession } from '../api/client';
import { useAction, useResource } from '../api/hooks';
import { replaySteps, sendStep, useSteps, type Kind } from '../api/outbox';
import { currentPosition } from '../api/position';
import { useLive } from '../api/realtime';
import { amountDue, cashIn, cashResult, nextStep, parseKroner, sortTasks, waitsForKitchen } from '../logic/driver';
import { handoversFor, needsProof, PIN_LENGTH, proofOf, type Handover, type Proof } from '../logic/handover';
import { clock, dateTime } from '../logic/time';
import { useApp } from '../store';
import { Btn, C, Card, Chip, Choice, Field, go, Head, Page, Row, Split, T, Tag, Tap } from '../ui';
import { addressLine, Confirm, EmptyLabel, ErrorText, Notice, Result, SignIn, Skeleton } from './common';
import { PushChoice } from './profile';

const readTasks = async () =>
  (await api.GET('/api/v1/delivery/tasks', { params: { query: { status: 'active' } } })).data!.items;
type Task = Awaited<ReturnType<typeof readTasks>>[number];
type Address = {
  street: string;
  houseNo: string;
  floor?: string | null;
  door?: string | null;
  postcode?: string;
  city?: string;
  instructions?: string | null;
};
const readShifts = async () => (await api.GET('/api/v1/delivery/shifts/current')).data!.items;
const EVENTS = ['delivery.assigned', 'delivery.updated', 'delivery.unassigned'];

const STAGE: Record<string, [string, string]> = {
  assigned: ['Ny opgave', 'New task'],
  accepted: ['Accepteret', 'Accepted'],
  picked_up: ['Afhentet', 'Picked up'],
  out_for_delivery: ['På vej', 'En route'],
  delivered: ['Leveret', 'Delivered'],
  failed: ['Mislykkedes', 'Failed'],
  unassigned: ['Flyttet', 'Moved'],
};
const REASONS = {
  no_answer: ['Intet svar', 'No answer'],
  wrong_address: ['Forkert adresse', 'Wrong address'],
  refused: ['Afvist', 'Refused'],
  unsafe: ['Ikke sikkert', 'Not safe'],
  age_not_verified: ['Kunden kunne ikke vise gyldigt ID', 'Customer could not show valid ID'],
  other: ['Andet', 'Other'],
} satisfies Record<string, [string, string]>;
type Reason = keyof typeof REASONS;
const HANDOVER: Record<Handover, [string, string]> = {
  left_at_door: ['Stillet ved døren efter aftale', 'Left at the door as agreed'],
  handed_to_other: ['Givet til en anden på adressen', 'Given to someone else at the address'],
  customer_no_pin: ['Kunden havde ikke koden', 'The customer did not have the code'],
};

/** Driver screens open only for people a restaurant has made a driver. The server checks every call. */
function Gate({ tab, children }: { tab?: string; children: ReactNode }) {
  const session = useSession(),
    { t } = useApp();
  if (isDriver(session)) return children;
  return (
    <Page tab={tab && '/account'}>
      <Head title={t('Bud', 'Driver')} on={() => go('/account', undefined, true)} />
      {session ? (
        <EmptyLabel
          title={t('Kun for bude', 'For drivers only')}
          text={t(
            'Din konto er ikke tilknyttet en restaurant som bud. Bed restauranten om at invitere dig.',
            'Your account isn’t linked to a restaurant as a driver. Ask the restaurant to invite you.',
          )}
          action={t('Til kundeappen', 'Back to customer')}
          on={() => go('/', undefined, true)}
        />
      ) : (
        <SignIn />
      )}
    </Page>
  );
}
/** Which restaurant(s) you drive for, on every driver screen. */
function Header({ on }: { on: boolean | undefined }) {
  const { t } = useApp(),
    places = drivesFor(useSession());
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row style={{ flex: 1 }}>
        <Bike color={C.accent} size={25} />
        <View style={{ flex: 1 }}>
          <T size={18} b>
            {places.map((r) => r.name).join(', ')}
          </T>
          <T color={C.muted}>{t('Bud', 'Driver')}</T>
        </View>
      </Row>
      {on !== undefined && <Tag ok={on} text={on ? t('På vagt', 'On shift') : t('Ikke på vagt', 'Off shift')} />}
    </Row>
  );
}
/** Steps saved without connection: sends them again and tells the driver what happened. */
function Waiting({ changed }: { changed: () => Promise<unknown> }) {
  const { t } = useApp(),
    user = useSession()?.user.id,
    steps = useSteps().filter((s) => s.user === user),
    [refused, setRefused] = useState<{ number: string; error: unknown }[]>([]);
  const pending = steps.length > 0;
  useEffect(() => {
    if (!pending) return;
    let live = true;
    const run = async () => {
      const result = await replaySteps();
      if (!live) return;
      if (result.refused.length)
        setRefused((old) => [...old, ...result.refused.map((r) => ({ number: r.step.number, error: r.error }))]);
      if (result.sent || result.refused.length) await changed();
    };
    void run();
    const timer = setInterval(() => void run(), 15000);
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run();
    });
    return () => {
      live = false;
      clearInterval(timer);
      app.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the queue fills or empties.
  }, [pending]);
  return (
    <>
      {pending && (
        <Notice
          text={
            t('Ingen forbindelse. Gemt og sendes automatisk: ', 'No connection. Saved and sent automatically: ') +
            steps.map((s) => '#' + s.number).join(', ')
          }
        />
      )}
      {refused.map((r, i) => (
        <Notice
          key={i}
          bad
          title={'#' + r.number + ' · ' + t('Den gemte handling blev afvist', 'The saved step was refused')}
          text={message(r.error, t)}
        />
      ))}
    </>
  );
}
function Route({ task }: { task: Task }) {
  const { t, money } = useApp(),
    due = amountDue(task),
    to = task.address as Address | null;
  return (
    <>
      <Split name={'#' + task.order.orderNumber} value={due ? money(due) : t('Betalt', 'Paid')} b />
      <Row>
        <Store size={21} color={C.accent} />
        <View style={{ flex: 1 }}>
          <T b>{task.restaurant.name}</T>
          {task.order.estimatedReadyAt && ['assigned', 'accepted'].includes(task.status) && (
            <T color={C.muted}>
              {task.order.status === 'ready'
                ? t('Klar til afhentning', 'Ready for pickup')
                : t('Klar ca. kl. ', 'Ready around ') + clock(task.order.estimatedReadyAt, 0)}
            </T>
          )}
        </View>
      </Row>
      <View style={{ height: 20, borderLeftWidth: 2, borderColor: C.line, marginLeft: 10 }} />
      <Row>
        <MapPin size={21} color={C.accent} />
        <View style={{ flex: 1 }}>
          <T b>{to ? addressLine(to) : '—'}</T>
          {to?.instructions ? <T color={C.muted}>{to.instructions}</T> : null}
        </View>
      </Row>
    </>
  );
}
export function Driver() {
  const { t } = useApp(),
    driver = isDriver(useSession());
  const state = useResource(
    async () => (driver ? { tasks: sortTasks(await readTasks()), shifts: await readShifts() } : { tasks: [], shifts: [] }),
    'driver',
    60000,
  );
  useLive(EVENTS, () => void state.reload(true));
  const on = state.data && state.data.shifts.length > 0;
  return (
    <Gate tab="/driver">
      <Page tab="/driver" refresh={() => state.reload(true)}>
        <Header on={on} />
        <T b size={28}>
          {t('Mine opgaver', 'My tasks')}
        </T>
        <Waiting changed={() => state.reload(true)} />
        <Result state={state} loading={<Skeleton h={230} rows={2} />}>
          {({ tasks }) => (
            <>
              {tasks.map((a) => (
                <Card key={a.id}>
                  <Tag text={t(...STAGE[a.status])} ok={a.status !== 'assigned'} />
                  <Route task={a} />
                  <Btn
                    title={t('Se opgave', 'View task')}
                    icon={ArrowRight}
                    on={() => router.push({ pathname: '/task', params: { id: a.id } })}
                  />
                </Card>
              ))}
              {!tasks.length &&
                (on ? (
                  <EmptyLabel
                    title={t('Ingen opgaver', 'No tasks')}
                    text={t('Nye leveringer dukker op her med det samme.', 'New deliveries show up here at once.')}
                    action={t('Se historik', 'View history')}
                    on={() => go('/driver-history', undefined, true)}
                  />
                ) : (
                  <EmptyLabel
                    title={t('Klar til at køre?', 'Ready to ride?')}
                    text={t('Start din vagt for at få leveringer.', 'Start your shift to get deliveries.')}
                    action={t('Gå til vagt', 'Go to shift')}
                    on={() => go('/driver-shift', undefined, true)}
                  />
                ))}
            </>
          )}
        </Result>
        <Btn alt title={t('Til kundeappen', 'Back to customer')} on={() => go('/', undefined, true)} />
      </Page>
    </Gate>
  );
}
export function Shift() {
  const { t, lang } = useApp(),
    session = useSession(),
    driver = isDriver(session),
    act = useAction(),
    [ending, end] = useState('');
  const state = useResource(
    async () => (driver ? { tasks: await readTasks(), shifts: await readShifts() } : { tasks: [], shifts: [] }),
    'shift',
  );
  const places = drivesFor(session);
  const save = (action: () => Promise<unknown>) =>
    void act.run(async () => {
      try {
        await action();
      } finally {
        end('');
        await state.reload(true);
      }
    });
  return (
    <Gate tab="/driver-shift">
      <Page tab="/driver-shift" refresh={() => state.reload(true)}>
        <Header on={state.data && state.data.shifts.length > 0} />
        <T b size={28}>
          {t('Vagt', 'Shift')}
        </T>
        <ErrorText error={act.error} />
        <Result state={state} loading={<Skeleton h={190} />}>
          {({ tasks, shifts }) =>
            places.map((r) => {
              const shift = shifts.find((s) => s.restaurantId === r.id),
                busy = tasks.filter((a) => a.restaurant.id === r.id).length;
              return (
                <Card key={r.id}>
                  <Clock color={C.accent} />
                  <T size={20} b>
                    {shift ? t('Du er på vagt', 'Your shift is active') : t('Start en ny vagt', 'Start a new shift')}
                  </T>
                  <T color={C.muted}>
                    {r.name}
                    {shift ? t(' · siden ', ' · since ') + clock(shift.startedAt, lang) : ''}
                  </T>
                  {shift && busy > 0 && (
                    <T color={C.muted}>{t('Afslut aktive leveringer først.', 'Finish active deliveries first.')}</T>
                  )}
                  {shift && ending === shift.id ? (
                    <Confirm
                      title={t('Afslut vagten?', 'End the shift?')}
                      text={t('Aflever kontanterne til restauranten.', 'Hand in the cash to the restaurant.')}
                      action={t('Afslut vagt', 'End shift')}
                      busy={act.busy}
                      cancel={() => end('')}
                      on={() =>
                        save(() =>
                          api.POST('/api/v1/delivery/shifts/{shiftId}/end', { params: { path: { shiftId: shift.id } } }),
                        )
                      }
                    />
                  ) : (
                    <Btn
                      alt={!!shift}
                      busy={act.busy}
                      disabled={!!shift && busy > 0}
                      title={shift ? t('Afslut vagt', 'End shift') : t('Start vagt', 'Start shift')}
                      on={() =>
                        shift
                          ? end(shift.id)
                          : save(() => api.POST('/api/v1/delivery/shifts/start', { body: { restaurantId: r.id } }))
                      }
                    />
                  )}
                </Card>
              );
            })
          }
        </Result>
        <Card>
          <PushChoice title={t('Opgavebeskeder', 'Task alerts')} />
          <Choice link title={t('Til kundeappen', 'Back to customer')} on={() => go('/', undefined, true)} />
        </Card>
      </Page>
    </Gate>
  );
}
export function DriverHistory() {
  const { t, money, lang } = useApp(),
    driver = isDriver(useSession()),
    more = useAction();
  const read = async (before?: string) =>
    (await api.GET('/api/v1/delivery/tasks', { params: { query: { status: 'history', before } } })).data!;
  const state = useResource(async () => {
    if (!driver) return { items: [], nextBefore: null, shifts: [] };
    const [page, shifts] = await Promise.all([read(), readShifts()]);
    return { ...page, shifts };
  }, 'driver-history');
  const shifts = state.data?.shifts ?? [],
    items = state.data?.items ?? [];
  // The total is what the driver holds now, so it counts the current shift only.
  const since = shifts.map((s) => s.startedAt).sort()[0];
  const cash = items
    .filter((a) => shifts.some((s) => s.restaurantId === a.restaurant.id && (a.deliveredAt ?? '') >= s.startedAt))
    .reduce((n, a) => n + cashIn(a), 0);
  return (
    <Gate tab="/driver-history">
      <Page tab="/driver-history" refresh={() => state.reload(true)}>
        <Header on={state.data && shifts.length > 0} />
        <T size={28} b>
          {t('Historik', 'History')}
        </T>
        <Waiting changed={() => state.reload(true)} />
        <Result state={state} loading={<Skeleton h={90} rows={4} />}>
          {(d) => (
            <>
              <Card>
                <Split b name={t('Kontant i alt', 'Net cash')} value={money(cash)} />
                <T color={C.muted} size={14}>
                  {since
                    ? t('På denne vagt, siden ', 'This shift, since ') + clock(since, lang)
                    : t('Tælles, når du er på vagt.', 'Counted while you’re on shift.')}
                </T>
                {!d.items.length && (
                  <T color={C.muted}>{t('Ingen afsluttede opgaver.', 'No completed tasks.')}</T>
                )}
              </Card>
              {d.items.map((a) => (
                <Card key={a.id}>
                  <Split b name={'#' + a.order.orderNumber + ' · ' + a.restaurant.name} value={money(cashIn(a))} />
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Tag
                      ok={a.status === 'delivered'}
                      text={a.failReason ? t(...REASONS[a.failReason]) : t(...STAGE[a.status])}
                    />
                    <T size={13} color={C.muted}>
                      {dateTime(a.deliveredAt ?? a.failedAt ?? a.assignedAt, lang)}
                    </T>
                  </Row>
                </Card>
              ))}
              <ErrorText error={more.error} />
              {d.nextBefore && (
                <Btn
                  alt
                  busy={more.busy}
                  title={t('Vis flere', 'Show more')}
                  on={() =>
                    void more.run(async () => {
                      const page = await read(d.nextBefore!);
                      state.mutate({ ...d, items: [...d.items, ...page.items], nextBefore: page.nextBefore });
                    })
                  }
                />
              )}
            </>
          )}
        </Result>
      </Page>
    </Gate>
  );
}
export function TaskView() {
  return (
    <Gate>
      <TaskScreen />
    </Gate>
  );
}
function TaskScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>(),
    { t } = useApp(),
    user = useSession()?.user.id,
    queued = useSteps().find((s) => s.taskId === id && s.user === user),
    act = useAction(),
    [failing, setFailing] = useState(false),
    [proof, setProof] = useState<Proof | null>(null),
    [tries, retry] = useState(0),
    [pay, setPay] = useState<object | null>(null);
  const state = useResource(
    async () => (await api.GET('/api/v1/delivery/tasks/{taskId}', { params: { path: { taskId: id } } })).data!,
    'task/' + id,
    60000,
  );
  const reload = () => state.reload(true);
  useLive(EVENTS, () => void reload());
  const a = state.data,
    gone = !!state.error && [403, 404].includes((state.error as { status?: number }).status ?? 0),
    closed = gone || (!!a && ['delivered', 'failed', 'unassigned'].includes(a.status));
  const send = (kind: Kind, body: object = {}) =>
    void act.run(async () => {
      if (!a) return;
      try {
        await sendStep(a.id, a.order.orderNumber, kind, { ...body, version: a.version });
      } catch (error) {
        // A wrong code is typed again from the start.
        if (error instanceof ApiError && error.code.startsWith('DELIVERY_PIN_')) retry(tries + 1);
        throw error;
      } finally {
        await reload();
      }
      if (kind === 'complete' || kind === 'fail') go('/driver-history', undefined, true);
    });
  const home = () => go('/driver', undefined, true);
  if (closed && !act.busy)
    return (
      <Page>
        <Head title={t('Opgave', 'Task')} on={home} />
        <EmptyLabel
          title={
            a?.status === 'delivered'
              ? t('Leveret', 'Delivered')
              : a?.status === 'failed'
                ? t('Meldt mislykket', 'Reported as failed')
                : t('Leveringen er flyttet', 'The delivery was moved')
          }
          text={
            a?.status === 'failed'
              ? t('Bring maden tilbage til restauranten.', 'Bring the food back to the restaurant.')
              : a?.status === 'delivered'
                ? t('Godt gået!', 'Well done!')
                : t('Restauranten har givet den til en anden.', 'The restaurant gave it to someone else.')
          }
          action={t('Til opgaver', 'To tasks')}
          on={home}
        />
      </Page>
    );
  const step = a && nextStep(a.status),
    blocked = !!a && waitsForKitchen(a),
    delivering = a?.status === 'out_for_delivery',
    due = a ? amountDue(a) : 0,
    proving = !!a && delivering && needsProof(a);
  return (
    <Page
      refresh={reload}
      footer={
        a && !failing ? (
          <>
            <ErrorText error={act.error} />
            <Btn
              busy={act.busy}
              title={
                queued
                  ? t('Sendes, når du er online', 'Sent when you’re online')
                  : blocked
                    ? t('Venter på køkkenet', 'Waiting for the kitchen')
                    : step === 'accept'
                      ? t('Acceptér opgave', 'Accept task')
                      : step === 'picked-up'
                        ? t('Mad afhentet', 'Picked up')
                        : step === 'out-for-delivery'
                          ? t('Kør til kunden', 'Head to the customer')
                          : t('Bekræft levering', 'Confirm delivery')
              }
              disabled={!!queued || blocked || (delivering && due > 0 && !pay) || (proving && !proof)}
              on={() =>
                step
                  ? send(step)
                  : send('complete', { ...(due > 0 ? pay! : { method: 'prepaid', collectedAmountOre: 0 }), ...(proving ? proof! : {}) })
              }
            />
          </>
        ) : undefined
      }
    >
      <Head title={t('Opgave', 'Task')} on={home} />
      <Waiting changed={reload} />
      <Result state={state} loading={<Skeleton h={260} rows={2} />}>
        {(task) => (
          <>
            <Card>
              <Tag text={t(...STAGE[task.status])} ok={task.status !== 'assigned'} />
              <Route task={task} />
              {task.order.minAge ? (
                <Notice
                  title={task.order.minAge + '+'}
                  text={t(
                    `Aldersgrænse ${task.order.minAge} år: se gyldigt ID, før du afleverer maden.`,
                    `Age limit ${task.order.minAge}: check valid ID before you hand over the food.`,
                  )}
                />
              ) : null}
              {task.order.note ? <Notice text={task.order.note} title={t('Besked', 'Note')} /> : null}
              {task.navigation && (
                <Row>
                  <View style={{ flex: 1 }}>
                    <Btn alt icon={Navigation} title="Google" on={() => void Linking.openURL(task.navigation!.google)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Btn alt icon={Navigation} title="Apple" on={() => void Linking.openURL(task.navigation!.apple)} />
                  </View>
                </Row>
              )}
              <Choice
                link
                icon={Phone}
                title={t('Ring til ', 'Call ') + task.customer.name}
                on={() => void Linking.openURL('tel:' + task.customer.phone)}
              />
            </Card>
            <Card>
              {task.order.items.map((i, n) => (
                <View key={n}>
                  <T b>
                    {i.qty} × {i.name}
                    {i.variant ? ` (${i.variant})` : ''}
                  </T>
                  {i.options.length ? (
                    <T size={13} color={C.muted}>
                      {i.options.join(' · ')}
                    </T>
                  ) : null}
                </View>
              ))}
            </Card>
            {['picked_up', 'out_for_delivery'].includes(task.status) && !failing && <SharePosition taskId={task.id} />}
            {delivering &&
              !queued &&
              (failing ? (
                <Fail
                  minAge={task.order.minAge}
                  phone={task.customer.phone}
                  busy={act.busy}
                  error={act.error}
                  cancel={() => setFailing(false)}
                  on={(reason, note) => send('fail', { reason, ...(note ? { note } : {}) })}
                />
              ) : (
                <>
                  {proving && <HandOver key={tries} task={task} change={setProof} />}
                  {due > 0 ? <Collect due={due} change={setPay} /> : <Tag text={t('Allerede betalt', 'Already paid')} ok />}
                  <Tap on={() => setFailing(true)}>
                    <T b color={C.red}>
                      {t('Kunne ikke levere', 'Report failed delivery')}
                    </T>
                  </Tap>
                </>
              ))}
          </>
        )}
      </Result>
    </Page>
  );
}
/** F33/F37: the customer's code (or how the food was handed over without it) and the ID check. */
function HandOver({ task, change }: { task: Task; change: (proof: Proof | null) => void }) {
  const { t } = useApp(),
    [pin, setPin] = useState(''),
    [noPin, setNoPin] = useState(false),
    [handover, setHandover] = useState<Handover | null>(null),
    [idChecked, setChecked] = useState(false);
  const minAge = task.order.minAge,
    withoutPin = noPin || task.pinLocked,
    key = JSON.stringify(proofOf(task, { pin, withoutPin, handover, idChecked }));
  useEffect(() => {
    change(JSON.parse(key) as Proof | null);
  }, [key, change]);
  return (
    <Card>
      {task.pinRequired && (
        <>
          <T b size={18}>
            {withoutPin ? t('Levering uden kode', 'Delivery without a code') : t('Kundens kode', 'The customer’s code')}
          </T>
          <T color={C.muted}>
            {task.pinLocked
              ? t(
                  'Koden er skrevet forkert for mange gange. Vælg, hvordan maden blev afleveret.',
                  'The code was wrong too many times. Choose how the food was handed over.',
                )
              : withoutPin
                ? t('Hvordan blev maden afleveret?', 'How was the food handed over?')
                : t('Bed kunden om den 4-cifrede kode fra ordresiden.', 'Ask the customer for the 4-digit code on their order page.')}
          </T>
          {withoutPin ? (
            handoversFor(minAge).map((h) => (
              <Choice key={h} title={t(...HANDOVER[h])} selected={handover === h} on={() => setHandover(h)} />
            ))
          ) : (
            <Field
              title={t('4-cifret kode', '4-digit code')}
              placeholder="0000"
              keyboardType="number-pad"
              autoComplete="off"
              value={pin}
              onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, PIN_LENGTH))}
              maxLength={PIN_LENGTH}
            />
          )}
          {!task.pinLocked && (
            <Tap on={() => setNoPin(!noPin)}>
              <T b color={C.accent}>
                {noPin ? t('Skriv koden i stedet', 'Enter the code instead') : t('Kunden har ikke koden', 'The customer doesn’t have the code')}
              </T>
            </Tap>
          )}
        </>
      )}
      {minAge ? (
        <>
          <Choice
            title={t(`Jeg har set gyldigt ID (mindst ${minAge} år)`, `I have seen valid ID (at least ${minAge})`)}
            selected={idChecked}
            on={() => setChecked(!idChecked)}
          />
          <T size={13} color={C.muted}>
            {t(
              'Ingen gyldigt ID? Aflevér ikke maden, og meld leveringen mislykket.',
              'No valid ID? Don’t hand over the food; report the delivery as failed.',
            )}
          </T>
        </>
      ) : null}
    </Card>
  );
}
/** What the customer pays at the door (design 08). Gives the parent a valid payment, or null. */
function Collect({ due, change }: { due: number; change: (payment: object | null) => void }) {
  const { t, money } = useApp(),
    [mode, setMode] = useState<'cash' | 'terminal' | 'split'>('cash'),
    [text, setText] = useState(''),
    [keep, setKeep] = useState(false),
    [short, setShort] = useState(false),
    [ref, setRef] = useState('');
  const received = parseKroner(text),
    cash = cashResult(due, received, keep),
    split = mode === 'split' && received !== null && received > 0 && received < due;
  const terminalRef = ref.trim() || undefined;
  let payment: object | null = null;
  if (mode === 'terminal') payment = { method: 'terminal', collectedAmountOre: due, terminalRef };
  else if (split)
    payment = {
      collections: [
        { method: 'cash', amountOre: received },
        { method: 'terminal', amountOre: due - received!, terminalRef },
      ],
    };
  else if (mode === 'cash' && received && (cash.ok || short)) payment = { method: 'cash', collectedAmountOre: cash.collected };
  const key = JSON.stringify(payment);
  useEffect(() => {
    change(JSON.parse(key) as object | null);
  }, [key, change]);
  return (
    <Card>
      <Wallet color={C.accent} />
      <Split name={t('Opkræv', 'Collect')} value={money(due)} b />
      <Row style={{ flexWrap: 'wrap' }}>
        <Chip label={t('Kontant', 'Cash')} active={mode === 'cash'} on={() => setMode('cash')} />
        <Chip label={t('Kort', 'Card')} active={mode === 'terminal'} on={() => setMode('terminal')} />
        <Chip label={t('Delt', 'Split')} active={mode === 'split'} on={() => setMode('split')} />
      </Row>
      {mode !== 'terminal' && (
        <Field
          title={mode === 'split' ? t('Kontant i kr.', 'Cash in DKK') : t('Modtaget i kr.', 'Received in DKK')}
          value={text}
          keyboardType="decimal-pad"
          onChangeText={(v) => {
            setText(v);
            setShort(false);
          }}
          maxLength={10}
        />
      )}
      {mode === 'cash' &&
        (received === null ? (
          <T color={C.muted}>{t('Angiv beløbet for at beregne byttepenge.', 'Enter the amount to calculate change.')}</T>
        ) : !cash.ok ? (
          <>
            <T color={C.red}>
              {t('Der mangler ', 'Missing ')}
              {money(due - received)}
            </T>
            <Choice
              title={t('Aflevér alligevel. Restauranten ser forskellen.', 'Hand over anyway. The restaurant sees the difference.')}
              selected={short}
              on={() => setShort(!short)}
            />
          </>
        ) : (
          <>
            <Split name={t('Byttepenge', 'Change')} value={money(keep ? 0 : cash.change)} b />
            {cash.change > 0 && (
              <Choice
                title={t('Kunden vil ikke have byttepenge', 'The customer doesn’t want change')}
                selected={keep}
                on={() => setKeep(!keep)}
              />
            )}
          </>
        ))}
      {mode === 'split' && (
        <Split name={t('Resten på kort', 'Rest by card')} value={split ? money(due - received!) : '—'} b />
      )}
      {mode !== 'cash' && (
        <Field title={t('Terminal-reference (valgfri)', 'Terminal reference (optional)')} value={ref} onChangeText={setRef} maxLength={64} />
      )}
    </Card>
  );
}
function Fail({
  minAge,
  phone,
  busy,
  error,
  on,
  cancel,
}: {
  minAge: number | null;
  phone: string;
  busy: boolean;
  error: unknown;
  on: (reason: Reason, note: string) => void;
  cancel: () => void;
}) {
  const { t } = useApp(),
    [reason, setReason] = useState<Reason | null>(null),
    [note, setNote] = useState('');
  return (
    <Card>
      <T size={20} b>
        {t('Hvorfor kunne du ikke levere?', 'Why did delivery fail?')}
      </T>
      {(Object.keys(REASONS) as Reason[]).filter((r) => r !== 'age_not_verified' || minAge).map((r) => (
        <Choice key={r} title={t(REASONS[r][0], REASONS[r][1])} selected={reason === r} on={() => setReason(r)} />
      ))}
      {reason === 'no_answer' && (
        <Btn alt icon={Phone} title={t('Prøv at ringe igen', 'Try calling again')} on={() => void Linking.openURL('tel:' + phone)} />
      )}
      <Field
        title={reason === 'other' ? t('Hvad skete der?', 'What happened?') : t('Note (valgfri)', 'Note (optional)')}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={300}
      />
      <T size={14} color={C.muted}>
        {t('Bring maden tilbage til restauranten.', 'Bring the food back to the restaurant.')}
      </T>
      <ErrorText error={error} />
      <Btn
        busy={busy}
        disabled={!reason || (reason === 'other' && !note.trim())}
        title={t('Bekræft fejl', 'Confirm failure')}
        on={() => reason && on(reason, note.trim())}
      />
      <Btn alt disabled={busy} title={t('Fortryd', 'Go back')} on={cancel} />
    </Card>
  );
}
/** Opt-in per delivery, only while this screen is open; leaving it or finishing stops the sharing. */
function SharePosition({ taskId }: { taskId: string }) {
  const { t } = useApp(),
    [on, set] = useState(false),
    [problem, setProblem] = useState<unknown>();
  useEffect(() => {
    if (!on) return;
    let live = true,
      busy = false,
      first = true;
    const sample = async () => {
      if (busy || AppState.currentState !== 'active') return;
      busy = true;
      try {
        // Only the first reading may ask for better accuracy, not every one after it.
        const mayAsk = first;
        first = false;
        const at = await currentPosition(mayAsk);
        if (!live) return;
        // The server takes positions within 150 metres only.
        if ((at.coords.accuracy ?? 999) > 150) throw new ApiError('WEAK_GPS');
        await api.PUT('/api/v1/delivery/tasks/{taskId}/location', {
          params: { path: { taskId } },
          body: {
            lat: at.coords.latitude,
            lng: at.coords.longitude,
            accuracy: at.coords.accuracy ?? 0,
            at: new Date(at.timestamp).toISOString(),
          },
        });
        if (live) setProblem(undefined);
      } catch (error) {
        if (!live) return;
        setProblem(error);
        // Not this driver's task any more, or the server has sharing turned off.
        if (error instanceof ApiError && [401, 403, 404].includes(error.status)) set(false);
      } finally {
        busy = false;
      }
    };
    void sample();
    const timer = setInterval(() => void sample(), 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [on, taskId]);
  async function toggle() {
    setProblem(undefined);
    if (on) return set(false);
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (granted) set(true);
    else setProblem(new ApiError('LOCATION_DENIED'));
  }
  return (
    <Card>
      <Choice selected={on} title={t('Del position', 'Share location')} on={() => void toggle()} />
      <T color={C.muted} size={13}>
        {t(
          'Kunden ser din position på denne levering, mens skærmen er åben.',
          'The customer sees your position for this delivery while this screen is open.',
        )}
      </T>
      {problem ? (
        <T size={13} color={C.red}>
          {problem instanceof ApiError && problem.code === 'LOCATION_DENIED'
            ? message(problem, t)
            : t('Positionen kunne ikke deles lige nu.', 'Your position couldn’t be shared right now.')}
        </T>
      ) : null}
    </Card>
  );
}
