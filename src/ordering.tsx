import { RoutePreview } from './route-preview';
import { View } from 'react-native';
import { useRef, useState } from 'react';
import { ArrowRight, MapPin, Clock, Wallet, CreditCard, Check, Truck, ShoppingBag } from 'lucide-react-native';
import {
  Page,
  Head,
  C,
  T,
  Row,
  Card,
  Btn,
  Choice,
  Qty,
  Pic,
  Split,
  Empty,
  Tag,
  Field,
  Chip,
  Tap,
  go,
  useIdParam,
} from './ui';
import { Mode } from './discovery';
import { dishes, shops, sum, cost, same, extraNames, type Order, type Group } from './model';
import { useApp } from './store';

function Bill({ g, edit = false }: { g: Group; edit?: boolean }) {
  const { t, lang, money, setLines, setModes } = useApp(),
    s = shops[g.shop];
  return (
    <Card>
      <Row>
        <View style={{ flex: 1, gap: 3 }}>
          <T b size={18}>
            {s.name}
          </T>
          <T size={13} color={C.muted}>
            {g.pickup ? s.street : s.eta + '–' + (s.eta + 10) + ' min'}
          </T>
        </View>
        <Tag text={g.pickup ? t('Afhentning', 'Pickup') : t('Levering', 'Delivery')} />
      </Row>
      {edit && <Mode value={g.pickup} on={(v) => setModes((m) => ({ ...m, [g.shop]: v }))} />}
      {g.lines.map((l, i) => (
        <Row key={i} style={{ alignItems: 'flex-start' }}>
          <Pic src={dishes[l.id].photo} h={60} w={60} />
          <View style={{ flex: 1, gap: 6 }}>
            <Split name={(edit ? '' : l.qty + ' × ') + dishes[l.id].name} value={money(cost(l))} />
            {(l.big || l.extra) && (
              <T size={12} color={C.muted}>
                {[l.big && t('Stor', 'Large'), l.extra && extraNames[g.shop][lang]].filter(Boolean).join(' · ')}
              </T>
            )}
            {edit && (
              <Qty
                n={l.qty}
                set={(qty) =>
                  setLines((lines) => lines.map((a) => (same(l, a) ? { ...a, qty } : a)).filter((a) => a.qty > 0))
                }
              />
            )}
          </View>
        </Row>
      ))}
      {g.discount > 0 && <Split name={t('Rabat', 'Discount')} value={'− ' + money(g.discount)} />}
      <Split name={t('Levering', 'Delivery')} value={money(g.fee)} />
      <Split name={t('I alt', 'Total')} value={money(g.total)} b />
      {g.missing > 0 && (
        <Btn
          alt
          title={t('Tilføj for ', 'Add ') + money(g.missing) + t(' mere', ' more')}
          on={() => go('/restaurant', g.shop)}
        />
      )}
    </Card>
  );
}
function EmptyCart() {
  const { t } = useApp();
  return (
    <Page>
      <Head title={t('Kurv', 'Cart')} />
      <Empty
        title={t('Din kurv er tom', 'Your cart is empty')}
        subtitle={t('Se hvad der er i nærheden.', 'See what’s nearby.')}
        action={t('Find mad', 'Find food')}
        on={() => go('/', undefined, true)}
      />
    </Page>
  );
}
export function Cart() {
  const { groups, t, money, coupon, setCoupon, setCategory } = useApp();
  const [code, set] = useState(''),
    [invalid, err] = useState(false);
  if (!groups.length) return <EmptyCart />;
  return (
    <Page
      footer={
        <Btn
          title={t('Gå til kassen', 'Checkout') + '   ·   ' + money(sum(groups))}
          icon={ArrowRight}
          disabled={groups.some((g) => g.missing > 0)}
          on={() => go('/checkout')}
        />
      }
    >
      <Head title={t('Din kurv', 'Your cart')} />
      {groups.map((g) => (
        <Bill key={g.shop} g={g} edit />
      ))}
      {groups.length < 3 && (
        <Btn
          alt
          title={t('Tilføj fra et andet sted', 'Add from another place')}
          on={() => {
            setCategory(-1);
            go('/');
          }}
        />
      )}
      <Card>
        {coupon ? (
          <Choice title={t('10 % rabat · Fjern', '10% discount · Remove')} selected on={() => setCoupon(false)} />
        ) : (
          <>
            <Field
              value={code}
              onChangeText={(v) => {
                set(v);
                err(false);
              }}
              title={t('Rabatkode', 'Promo code')}
              placeholder="DEMO10"
              autoCapitalize="characters"
            />
            {invalid && <T color={C.red}>{t('Prøv DEMO10', 'Try DEMO10')}</T>}
            <Btn
              alt
              title={t('Brug kode', 'Apply code')}
              on={() => {
                if (code.trim().toUpperCase() === 'DEMO10') setCoupon(true);
                else err(true);
              }}
            />
          </>
        )}
      </Card>
    </Page>
  );
}
export function Checkout() {
  const { groups, t, money, address, save, clear, orders, member } = useApp(),
    [card, setCard] = useState(false),
    [time, setTime] = useState(0),
    [note, setNote] = useState(''),
    lock = useRef(false);
  if (!groups.length) return <EmptyCart />;
  const action = () => {
    if (lock.current || groups.some((g) => g.missing)) return;
    lock.current = true;
    const id = orders[0].id + 1;
    save({ id, groups, card, time: ['', '18.30', '19.00'][time], note, address, cancelled: false, paid: [] });
    clear();
    go(card ? '/payment' : '/tracking', id, true);
  };
  return (
    <Page
      footer={
        <Btn
          title={
            (card ? t('Fortsæt', 'Continue') : t('Bestil i demo', 'Place demo order')) +
            '   ·   ' +
            money(sum(groups))
          }
          on={action}
          disabled={groups.some((g) => g.missing > 0)}
        />
      }
    >
      <Head title={t('Kasse', 'Checkout')} />
      <Tag text={t('Demo · Ingen betaling', 'Demo · No real charges')} />
      <Card>
        <T b>{member ? 'Sofie Jensen' : t('Gæst · Testprofil', 'Guest · Sample profile')}</T>
        <T size={14} color={C.muted}>
          +45 •• •• 00 42 · {t('Bekræftet i demo', 'Verified in demo')}
        </T>
        {!member && <Choice link title={t('Log ind i stedet', 'Sign in instead')} on={() => go('/login')} />}
      </Card>
      <Card>
        {groups.some((g) => !g.pickup) && <Choice link icon={MapPin} title={address} on={() => go('/address')} />}
        <Row>
          <Clock size={18} color={C.accent} />
          <T b>{t('Tidspunkt', 'Time')}</T>
        </Row>
        <Row style={{ flexWrap: 'wrap' }}>
          {[t('Hurtigst muligt', 'As soon as possible'), '18.30', '19.00'].map((x, i) => (
            <Chip key={x} label={x} active={time === i} on={() => setTime(i)} />
          ))}
        </Row>
        <Field
          title={t('Besked (valgfri)', 'Note (optional)')}
          value={note}
          onChangeText={setNote}
          maxLength={160}
        />
      </Card>
      <Card>
        <T b size={18}>
          {t('Betaling', 'Payment')}
        </T>
        <Choice
          title={t('Kontant ved modtagelse', 'Cash on receipt')}
          icon={Wallet}
          selected={!card}
          on={() => setCard(false)}
        />
        <Choice
          title={t('Kort · Demo', 'Card · Demo')}
          selected={card}
          icon={CreditCard}
          on={() => setCard(true)}
        />
      </Card>
      {groups.length > 1 && (
        <T b color={C.accent}>
          {t('Hver restaurant betales separat.', 'Each restaurant is paid separately.')}
        </T>
      )}
      {groups.map((g) => (
        <Bill key={g.shop} g={g} />
      ))}
      <Split name={t('Samlet beløb', 'Grand total')} value={money(sum(groups))} b />
    </Page>
  );
}
function useOrder() {
  const id = useIdParam(),
    { orders } = useApp();
  return orders.find((o) => o.id === id);
}
export function Payment() {
  const { t, money, save } = useApp(),
    o = useOrder();
  if (!o || !o.card || o.cancelled) return <Orders />;
  const left = o.groups.filter((g) => !o.paid.includes(g.shop));
  return (
    <Page>
      <Head title={t('Betaling', 'Payment')} on={() => go('/orders', undefined, true)} />
      <Tag text={t('Demo · Ingen rigtige kort', 'Demo · No real cards')} />
      <T size={26} b>
        {t('Til betaling', 'Remaining')} · {money(sum(left))}
      </T>
      {o.groups.map((g) => (
        <Card key={g.shop}>
          <Split b name={shops[g.shop].name} value={money(g.total)} />
          {o.paid.includes(g.shop) ? (
            <Tag text={t('Betalt', 'Paid')} ok />
          ) : (
            <Btn
              title={t('Simulér betaling', 'Simulate payment')}
              on={() => save({ ...o, paid: [...o.paid, g.shop] })}
            />
          )}
        </Card>
      ))}
      <Btn
        title={left.length ? t('Fortsæt senere', 'Continue later') : t('Følg ordre', 'Track order')}
        on={() => go(left.length ? '/orders' : '/tracking', o.id, true)}
      />
    </Page>
  );
}
function useStatus() {
  const { tasks, t } = useApp();
  return (o: Order, g: Group) => {
    const task = tasks.find((a) => a.order === o.id && a.shop === g.shop);
    const index = o.cancelled
      ? -1
      : o.card && !o.paid.includes(g.shop)
        ? -2
        : (task?.stage ?? o.pickupStages?.[g.shop] ?? 0);
    const steps = g.pickup
      ? [
          t('Ordre modtaget', 'Order received'),
          t('Tilberedes', 'Preparing'),
          t('Klar til afhentning', 'Ready for pickup'),
          t('Afhentet', 'Collected'),
        ]
      : [
          t('Ordre modtaget', 'Order received'),
          t('Tilberedes', 'Preparing'),
          t('På vej', 'On the way'),
          t('Leveret', 'Delivered'),
        ];
    return {
      index,
      steps,
      label:
        index === -1
          ? t('Annulleret', 'Cancelled')
          : index === -2
            ? t('Afventer betaling', 'Awaiting payment')
            : index === 4
              ? t('Levering mislykkedes', 'Delivery failed')
              : steps[index],
    };
  };
}
export function Orders() {
  const { t, orders, money } = useApp(),
    status = useStatus();
  return (
    <Page tab="/orders">
      <T b size={28}>
        {t('Ordrer', 'Orders')}
      </T>
      {orders.map((o) => (
        <Tap key={o.id} on={() => go('/tracking', o.id)}>
          <Card>
            <Split b name={'#' + o.id} value={money(sum(o.groups))} />
            {o.groups.map((g) => (
              <Row key={g.shop}>
                <Pic src={shops[g.shop].photo} h={54} w={54} />
                <View style={{ flex: 1 }}>
                  <T b>{shops[g.shop].name}</T>
                  <T color={C.accent} size={14}>
                    {status(o, g).label}
                  </T>
                </View>
                <ArrowRight size={19} color={C.muted} />
              </Row>
            ))}
          </Card>
        </Tap>
      ))}
    </Page>
  );
}
export function Tracking() {
  const o = useOrder(),
    { t, save, clear, setLines, setModes, lines, money } = useApp(),
    status = useStatus(),
    [confirm, set] = useState('');
  if (!o) return <Orders />;
  const pending = !o.cancelled && o.card && o.paid.length < o.groups.length,
    canCancel = o.paid.length === 0 && !o.cancelled && o.groups.every((g) => status(o, g).index <= 0);
  function again() {
    if (!o) return;
    clear();
    setLines(o.groups.flatMap((g) => g.lines));
    setModes(Object.fromEntries(o.groups.map((g) => [g.shop, g.pickup])));
    go('/cart');
  }
  return (
    <Page>
      <Head title={'#' + o.id} on={() => go('/orders', undefined, true)} />
      <Tag text={t('Demoordre', 'Demo order')} />
      {pending && <Btn title={t('Fortsæt betaling', 'Resume payment')} on={() => go('/payment', o.id)} />}
      {o.groups.map((g) => {
        const { index, steps, label } = status(o, g);
        return (
          <Card key={g.shop}>
            <Row>
              <Pic src={shops[g.shop].photo} h={60} w={60} />
              <View style={{ flex: 1 }}>
                <T b size={17}>
                  {shops[g.shop].name}
                </T>
                <T size={14} color={C.muted}>
                  {g.pickup ? shops[g.shop].street : o.address}
                </T>
              </View>
            </Row>
            <T size={23} b>
              {label}
            </T>
            {index === 2 && !g.pickup && <RoutePreview />}
            {index >= 0 && index < 4 && (
              <>
                {index < 3 && (
                  <Tag text={o.time || shops[g.shop].eta + '–' + (shops[g.shop].eta + 10) + ' min'} ok />
                )}
                {steps.map((x, i) => (
                  <Row key={x}>
                    <View
                      style={{
                        backgroundColor: i <= index ? C.green : C.soft,
                        width: 25,
                        height: 25,
                        borderRadius: 15,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {i <= index && <Check size={15} color="white" />}
                    </View>
                    <T b={i === index} color={i === index ? C.ink : C.muted}>
                      {x}
                    </T>
                  </Row>
                ))}
              </>
            )}
            {g.lines.map((l, i) => (
              <Split key={i} name={l.qty + ' × ' + dishes[l.id].name} value={money(cost(l))} />
            ))}
            {g.discount > 0 && <Split name={t('Rabat', 'Discount')} value={'− ' + money(g.discount)} />}
            <Split name={t('Levering', 'Delivery')} value={money(g.fee)} />
            <Total group={g} />
            {g.pickup && index >= 0 && index < 3 && (
              <Btn
                alt
                title={'Demo · ' + steps[index + 1]}
                on={() => save({ ...o, pickupStages: { ...o.pickupStages, [g.shop]: index + 1 } })}
              />
            )}
          </Card>
        );
      })}
      {!o.cancelled && o.groups.some((g) => !g.pickup && status(o, g).index >= 0 && status(o, g).index < 3) && (
        <Btn alt icon={Truck} title={t('Åbn buddemo', 'Open driver demo')} on={() => go('/driver')} />
      )}
      {canCancel && <Btn alt title={t('Annuller ordre', 'Cancel order')} on={() => set('cancel')} />}
      <Btn
        title={t('Bestil igen', 'Reorder')}
        icon={ShoppingBag}
        on={() => (lines.length ? set('replace') : again())}
      />
      {confirm !== '' && (
        <Card>
          <T b>
            {confirm === 'replace'
              ? t('Erstat din nuværende kurv?', 'Replace your current cart?')
              : t('Annuller hele ordren?', 'Cancel the whole order?')}
          </T>
          <Btn
            title={t('Bekræft', 'Confirm')}
            on={() => {
              if (confirm === 'cancel') save({ ...o, cancelled: true });
              else again();
              set('');
            }}
          />
          <Btn alt title={t('Fortryd', 'Go back')} on={() => set('')} />
        </Card>
      )}
      <Choice link title={t('Hjælp og anmeldelse', 'Help and review')} on={() => go('/support', o.id)} />
    </Page>
  );
}
function Total({ group }: { group: Group }) {
  const { t, money } = useApp();
  return <Split name={t('I alt inkl. levering', 'Total with delivery')} value={money(group.total)} b />;
}
