import { RoutePreview } from './route-preview';
import { useState } from 'react';
import { View } from 'react-native';
import { Bike, Store, MapPin, Clock, Wallet, ArrowRight } from 'lucide-react-native';
import { Page, Head, C, T, Row, Card, Btn, Choice, Split, Empty, Tag, Field, Tap, go, useIdParam } from './ui';
import { shops, type Task } from './model';
import { useApp } from './store';

function DriverHeader() {
  const { shift, t } = useApp();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row>
        <Bike color={C.accent} size={25} />
        <T size={18} b>
          {t('Bud · Demo', 'Driver · Demo')}
        </T>
      </Row>
      <Tag ok={shift} text={shift ? t('På vagt', 'On shift') : t('Ikke på vagt', 'Off shift')} />
    </Row>
  );
}
function Route({ task }: { task: Task }) {
  const { t, money } = useApp(),
    s = shops[task.shop];
  return (
    <>
      <Split name={'#' + task.order} value={task.due ? money(task.due) : t('Betalt', 'Paid')} b />
      <Row>
        <Store size={21} color={C.accent} />
        <View style={{ flex: 1 }}>
          <T b>{s.name}</T>
          <T color={C.muted}>{s.street}</T>
        </View>
      </Row>
      <View style={{ height: 20, borderLeftWidth: 2, borderColor: C.line, marginLeft: 10 }} />
      <Row>
        <MapPin size={21} color={C.accent} />
        <T b>{task.address}</T>
      </Row>
    </>
  );
}
export function Driver() {
  const { shift, t, tasks } = useApp(),
    active = tasks.filter((x) => x.stage < 3);
  return (
    <Page tab="/driver">
      <DriverHeader />
      <T b size={28}>
        {t('Mine opgaver', 'My tasks')}
      </T>
      {!shift ? (
        <Empty
          title={t('Klar til at køre?', 'Ready to ride?')}
          subtitle={t('Start din demovagt for at se opgaver.', 'Start a demo shift to see your tasks.')}
          action={t('Gå til vagt', 'Go to shift')}
          on={() => go('/driver-shift', undefined, true)}
        />
      ) : !active.length ? (
        <Empty
          title={t('Ingen opgaver', 'No tasks')}
          subtitle={t('Alle leveringer er afsluttet.', 'All deliveries are closed.')}
          action={t('Se historik', 'View history')}
          on={() => go('/driver-history', undefined, true)}
        />
      ) : (
        active.map((a) => (
          <Card key={a.id}>
            <Tag
              text={[t('Ny opgave', 'New task'), t('Accepteret', 'Accepted'), t('På vej', 'En route')][a.stage]}
              ok={a.stage > 0}
            />
            <Route task={a} />
            <Btn title={t('Se opgave', 'View task')} icon={ArrowRight} on={() => go('/task', a.id)} />
          </Card>
        ))
      )}
      <Btn alt title={t('Til kundeappen', 'Back to customer')} on={() => go('/orders', undefined, true)} />
    </Page>
  );
}
export function Shift() {
  const { shift, setShift, t, tasks, driverAlerts: alerts, setDriverAlerts: setAlerts } = useApp(),
    busy = tasks.some((a) => a.stage === 1 || a.stage === 2);
  return (
    <Page tab="/driver-shift">
      <DriverHeader />
      <T b size={28}>
        {t('Vagt', 'Shift')}
      </T>
      <Card>
        <Clock color={C.accent} />
        <T size={20} b>
          {shift ? t('Du er på vagt', 'Your shift is active') : t('Start en ny vagt', 'Start a new shift')}
        </T>
        <T color={C.muted}>
          {busy
            ? t('Afslut aktive leveringer først.', 'Finish active deliveries first.')
            : t(
                'Denne demo viser opgaver fra flere restauranter.',
                'This demo shows tasks from multiple restaurants.',
              )}
        </T>
        <Btn
          disabled={busy && shift}
          title={shift ? t('Afslut vagt', 'End shift') : t('Start vagt', 'Start shift')}
          on={() => {
            setShift(!shift);
            go('/driver', undefined, true);
          }}
        />
      </Card>
      <Card>
        <Choice
          title={t('Opgavebeskeder · Demo', 'Task alerts · Demo')}
          selected={alerts}
          on={() => setAlerts(!alerts)}
        />
        <Choice link title={t('Til kundeappen', 'Back to customer')} on={() => go('/', undefined, true)} />
      </Card>
    </Page>
  );
}
export function TaskView() {
  const { t, tasks, setTasks, orders, money, shift } = useApp(),
    id = useIdParam(),
    a = tasks.find((x) => x.id === id),
    [share, set] = useState(false),
    [paid, P] = useState(''),
    [fail, F] = useState(false),
    [reason, R] = useState('');
  if (!shift || !a || a.stage >= 3) return <Driver />;
  const note = orders.find((o) => o.id === a.order)?.note;
  const received = /^\d{1,6}([.,]\d{1,2})?$/.test(paid) ? Math.round(Number(paid.replace(',', '.')) * 100) : 0;
  function advance(stage: number) {
    setTasks((old) =>
      old.map((x) =>
        x.id === id && x.stage === a?.stage
          ? { ...x, stage, reason: stage === 4 ? reason : undefined, received: stage === 3 ? received : undefined }
          : x,
      ),
    );
    if (stage > 2) go('/driver-history', undefined, true);
  }
  return (
    <Page
      footer={
        !fail ? (
          <Btn
            title={
              [
                t('Acceptér opgave', 'Accept task'),
                t('Mad afhentet', 'Picked up'),
                t('Bekræft levering', 'Confirm delivery'),
              ][a.stage]
            }
            disabled={a.stage === 2 && received < a.due}
            on={() => advance(a.stage + 1)}
          />
        ) : undefined
      }
    >
      <Head title={t('Opgave', 'Task')} on={() => go('/driver', undefined, true)} />
      <Card>
        {a.stage === 2 && <RoutePreview />}
        <Route task={a} />
        {note ? <T>{note}</T> : null}
      </Card>
      {a.stage === 2 && (
        <>
          {fail ? (
            <Card>
              <T size={20} b>
                {t('Hvorfor kunne du ikke levere?', 'Why did delivery fail?')}
              </T>
              {[t('Intet svar', 'No answer'), t('Forkert adresse', 'Wrong address'), t('Afvist', 'Refused')].map(
                (r) => (
                  <Choice key={r} title={r} selected={reason === r} on={() => R(r)} />
                ),
              )}
              <Btn disabled={!reason} title={t('Bekræft fejl', 'Confirm failure')} on={() => advance(4)} />
              <Btn alt title={t('Fortryd', 'Go back')} on={() => F(false)} />
            </Card>
          ) : (
            <>
              <Card>
                <Choice
                  selected={share}
                  title={t('Del position · Demo', 'Share location · Demo')}
                  on={() => set(!share)}
                />
                <T color={C.muted} size={13}>
                  {t('Ingen GPS-data indsamles.', 'No GPS data is collected.')}
                </T>
              </Card>
              {a.due > 0 ? (
                <Card>
                  <Wallet color={C.accent} />
                  <Split name={t('Opkræv', 'Collect')} value={money(a.due)} b />
                  <Field
                    title={t('Modtaget i kr.', 'Received in DKK')}
                    value={paid}
                    keyboardType="decimal-pad"
                    onChangeText={P}
                  />
                  {!paid ? (
                    <T color={C.muted}>
                      {t('Angiv beløbet for at beregne byttepenge.', 'Enter the amount to calculate change.')}
                    </T>
                  ) : received < a.due ? (
                    <T color={C.red}>{t('Beløbet skal dække ordren.', 'Enter enough to cover the order.')}</T>
                  ) : (
                    <Split name={t('Byttepenge', 'Change')} value={money(received - a.due)} b />
                  )}
                </Card>
              ) : (
                <Tag text={t('Allerede betalt', 'Already paid')} ok />
              )}
              <Tap on={() => F(true)}>
                <T b color={C.red}>
                  {t('Kunne ikke levere', 'Report failed delivery')}
                </T>
              </Tap>
            </>
          )}
        </>
      )}
    </Page>
  );
}
export function DriverHistory() {
  const { t, money, tasks } = useApp(),
    done = tasks.filter((a) => a.stage >= 3);
  return (
    <Page tab="/driver-history">
      <DriverHeader />
      <T size={28} b>
        {t('Historik', 'History')}
      </T>
      <Card>
        <Split
          b
          name={t('Kontant i alt', 'Net cash')}
          value={money(done.reduce((n, a) => (a.stage === 3 ? n + a.due : n), 0))}
        />
        {!done.length && <T color={C.muted}>{t('Ingen afsluttede opgaver.', 'No completed tasks.')}</T>}
      </Card>
      {done.map((a) => (
        <Card key={a.id}>
          <Split b name={'#' + a.order + ' · ' + shops[a.shop].name} value={money(a.stage === 3 ? a.due : 0)} />
          <Tag ok={a.stage === 3} text={a.reason || t('Leveret', 'Delivered')} />
        </Card>
      ))}
      <Btn title={t('Se kundeordrer', 'View customer orders')} on={() => go('/orders', undefined, true)} />
    </Page>
  );
}
