import { createContext, useContext, useState, type ReactNode } from 'react';
import { group, sample, tasksFor, type Line, type Task, type Order } from './model';
function useData() {
  const [lang, setLang] = useState(0),
    [address, setAddress] = useState(sample.address),
    [pickup, setPickup] = useState(false),
    [modes, setModes] = useState<Record<number, boolean>>({}),
    [fav, setFav] = useState<number[]>([]),
    [lines, setLines] = useState<Line[]>([]),
    [coupon, setCoupon] = useState(false),
    [orders, setOrders] = useState<Order[]>([sample]),
    [tasks, setTasks] = useState<Task[]>(tasksFor(sample)),
    [shift, setShift] = useState(false),
    [alerts, setAlerts] = useState(false),
    [driverAlerts, setDriverAlerts] = useState(false),
    [welcomed, setWelcomed] = useState(false),
    [member, setMember] = useState(false),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState(-1),
    [cuisine, setCuisine] = useState(''),
    [coupons, setCoupons] = useState<Record<string, string>>({}),
    [sort, setSort] = useState(0),
    [reviews, setReviews] = useState<Record<number, string>>({});
  const t = (da: string, en: string) => (lang ? en : da);
  const money = (v: number) =>
    // No-break spaces: an amount never splits over two lines.
    lang ? 'DKK\u00a0' + (v / 100).toFixed(2) : (v / 100).toFixed(2).replace('.', ',') + '\u00a0kr.';
  const groups = group(lines, pickup, modes, coupon);
  function setMode(value: boolean) {
    setPickup(value);
    setModes({});
  }
  function clear() {
    setLines([]);
    setModes({});
    setCoupon(false);
  }
  function save(o: Order) {
    setOrders((old) => [o, ...old.filter((a) => a.id !== o.id)]);
    setTasks((old) =>
      o.cancelled
        ? old.filter((a) => a.order !== o.id)
        : [...tasksFor(o).filter((x) => !old.some((a) => a.id === x.id)), ...old],
    );
  }
  return {
    lang,
    setLang,
    t,
    money,
    address,
    setAddress,
    pickup,
    setMode,
    modes,
    setModes,
    fav,
    setFav,
    lines,
    setLines,
    coupon,
    setCoupon,
    groups,
    orders,
    save,
    clear,
    tasks,
    setTasks,
    shift,
    setShift,
    driverAlerts,
    setDriverAlerts,
    alerts,
    setAlerts,
    welcomed,
    setWelcomed,
    member,
    setMember,
    query,
    setQuery,
    category,
    setCategory,
    cuisine,
    setCuisine,
    coupons,
    setCoupons,
    sort,
    setSort,
    reviews,
    setReviews,
  };
}
const Data = createContext<ReturnType<typeof useData> | null>(null);
export function Store({ children }: { children: ReactNode }) {
  return <Data.Provider value={useData()}>{children}</Data.Provider>;
}
export function useApp() {
  return useContext(Data)!;
}
