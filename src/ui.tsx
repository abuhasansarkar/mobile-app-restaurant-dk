import { router, useLocalSearchParams, type Href } from 'expo-router';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  type TextStyle,
  type ViewStyle,
  type TextInputProps,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, type ImageSource } from 'expo-image';
import {
  ArrowLeft,
  ArrowRight,
  Home,
  Search,
  ReceiptText,
  UserRound,
  ShoppingBag,
  Bike,
  History,
  Clock,
  Minus,
  Plus,
  Check,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react-native';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useApp } from './store';
import { sum } from './model';
export const C = {
  paper: '#fbf6f1',
  white: '#fff',
  line: '#ede4db',
  soft: '#f5efe9',
  ink: '#1f1f1f',
  muted: '#57534e',
  orange: '#cc4a0b',
  accent: '#b8400a',
  peach: '#ffe7d6',
  green: '#1b5e20',
  mint: '#e8f5e9',
  red: '#b71c1c',
};
export const go = (p: string, id?: number, replace = false) => {
  const href = (id == null ? p : p + '?id=' + id) as Href;
  if (replace) router.replace(href);
  else router.push(href);
};
export const back = (p = '/') => (router.canGoBack() ? router.back() : go(p, undefined, true));
export const useIdParam = () => Number(useLocalSearchParams<{ id?: string }>().id ?? 0);
type Box = { children?: ReactNode; style?: ViewStyle };
export function Row({ children, style }: Box) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, ...style }}>{children}</View>;
}
export function Card({ children, style }: Box) {
  return (
    <View
      style={{
        backgroundColor: C.white,
        padding: 15,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: C.line,
        gap: 12,
        ...style,
      }}
    >
      {children}
    </View>
  );
}
export function T({
  children,
  size = 15,
  b = false,
  color = C.ink,
  style,
  lines,
}: {
  children: ReactNode;
  size?: number;
  b?: boolean;
  color?: string;
  style?: TextStyle;
  lines?: number;
}) {
  return (
    <Text
      accessibilityRole={size >= 22 ? 'header' : undefined}
      numberOfLines={lines}
      style={{
        fontFamily: b ? 'Bold' : size < 14 ? 'Medium' : 'Inter',
        fontSize: size,
        lineHeight: Math.ceil(size * 1.36),
        // Android measures tightened small text too narrow, and short labels then wrap.
        letterSpacing: size >= 20 ? -0.75 : Platform.OS === 'android' ? 0 : -0.15,
        color,
        flexShrink: 1,
        ...style,
      }}
    >
      {children}
    </Text>
  );
}
export function Tap({
  children,
  style,
  on,
  label,
  selected,
  disabled = false,
}: {
  children: ReactNode;
  style?: ViewStyle;
  on: () => void;
  label?: string;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        { minHeight: 44, minWidth: 44, justifyContent: 'center' },
        style,
        { opacity: disabled ? 0.48 : pressed ? 0.67 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}
export function IconBtn({
  icon: Icon,
  on,
  label,
  active = false,
}: {
  icon: LucideIcon;
  on: () => void;
  label: string;
  active?: boolean;
}) {
  return (
    <Tap label={label} on={on} style={{ backgroundColor: C.white, alignItems: 'center', borderRadius: 25 }}>
      <Icon color={active ? C.orange : C.ink} size={21} fill={active ? C.orange : 'none'} />
    </Tap>
  );
}
export function Btn({
  title,
  on,
  alt = false,
  disabled = false,
  icon: Icon,
  busy = false,
}: {
  title: string;
  on: () => void;
  alt?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  busy?: boolean;
}) {
  const color = alt ? C.accent : C.white;
  return (
    <Tap
      on={on}
      label={title}
      disabled={disabled || busy}
      style={{
        minHeight: 52,
        backgroundColor: alt ? C.peach : C.orange,
        borderRadius: 15,
        paddingHorizontal: 15,
        paddingVertical: 12,
      }}
    >
      <Row style={{ justifyContent: 'center' }}>
        {busy ? <ActivityIndicator color={color} /> : Icon && <Icon size={20} color={color} />}
        <T color={color} size={16} b style={{ textAlign: 'center' }}>
          {title}
        </T>
      </Row>
    </Tap>
  );
}
export function Head({ title, right, on }: { title: string; right?: ReactNode; on?: () => void }) {
  const { t } = useApp();
  return (
    <Row>
      <IconBtn icon={ArrowLeft} label={t('Tilbage', 'Back')} on={on ?? (() => back())} />
      <T size={21} style={{ flex: 1 }} b>
        {title}
      </T>
      {right}
    </Row>
  );
}
export function Pic({
  src,
  h,
  w,
  r = 14,
  transparent = false,
}: {
  transparent?: boolean;
  src: number | ImageSource;
  h: number;
  w?: number;
  r?: number;
}) {
  return (
    <Image
      source={src}
      contentFit="cover"
      style={{
        height: h,
        width: w ?? '100%',
        borderRadius: r,
        backgroundColor: transparent ? 'transparent' : C.soft,
      }}
    />
  );
}
export function Field({ title, grow = false, ...props }: TextInputProps & { title: string; grow?: boolean }) {
  return (
    <View style={{ gap: 6, flexShrink: 1, flexGrow: grow ? 1 : 0, flexBasis: grow ? 0 : 'auto', minWidth: 0 }}>
      <T b size={14}>
        {title}
      </T>
      <TextInput
        accessibilityLabel={title}
        placeholderTextColor="#6b5e52"
        {...props}
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#8c7e70',
          padding: 13,
          fontSize: 16,
          fontFamily: 'Inter',
          color: C.ink,
          minHeight: 50,
          backgroundColor: C.white,
          textAlignVertical: props.multiline ? 'top' : 'center',
          ...(props.multiline ? { minHeight: 104 } : {}),
        }}
      />
    </View>
  );
}
export function Chip({ label, active, on }: { label: string; active: boolean; on: () => void }) {
  return (
    <Tap
      on={on}
      selected={active}
      style={{
        borderRadius: 25,
        paddingHorizontal: 15,
        alignItems: 'center',
        backgroundColor: active ? C.ink : C.white,
        borderWidth: 1,
        borderColor: active ? C.ink : C.line,
      }}
    >
      <T size={14} b color={active ? C.white : C.muted}>
        {label}
      </T>
    </Tap>
  );
}
export function Tag({ text, ok = false }: { text: string; ok?: boolean }) {
  return (
    <View
      style={{
        backgroundColor: ok ? C.mint : C.peach,
        alignSelf: 'flex-start',
        borderRadius: 20,
        paddingHorizontal: 11,
        paddingVertical: 6,
      }}
    >
      <T b size={12} color={ok ? C.green : C.accent}>
        {text}
      </T>
    </View>
  );
}
export function Choice({
  title,
  on,
  selected = false,
  icon: Icon,
  leading,
  was,
  link = false,
}: {
  title: string;
  on: () => void;
  selected?: boolean;
  icon?: LucideIcon;
  /** Shown in the icon's place, e.g. a flag. */
  leading?: ReactNode;
  /** A struck price after the title; only one the API sent (F42). */
  was?: string;
  link?: boolean;
}) {
  return (
    <Tap on={on} selected={link ? undefined : selected}>
      <Row>
        {leading ?? (Icon && <Icon size={20} color={C.accent} />)}
        <T style={{ flex: 1 }} b={selected}>
          {title}
          {was ? (
            <T size={13} color={C.muted} style={{ textDecorationLine: 'line-through' }}>
              {'   ' + was}
            </T>
          ) : null}
        </T>
        {link ? (
          <ChevronRight size={18} color={C.muted} />
        ) : (
          <View
            style={{
              height: 24,
              width: 24,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: selected ? C.orange : '#8c7e70',
              backgroundColor: selected ? C.orange : C.white,
            }}
          >
            {selected && <Check size={16} color="white" />}
          </View>
        )}
      </Row>
    </Tap>
  );
}
export function Split({ name, value, b = false }: { name: string; value: string; b?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <T size={b ? 17 : 14} b={b} color={b ? C.ink : C.muted}>
        {name}
      </T>
      {/* A long name wraps before the amount does. */}
      <T b size={b ? 17 : 14} style={{ flexShrink: 0, maxWidth: '70%' }}>
        {value}
      </T>
    </Row>
  );
}
export function Qty({
  n,
  set,
  min = 0,
  max = 99,
  disabled = false,
}: {
  n: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  const { t } = useApp();
  return (
    <Row style={{ backgroundColor: C.soft, borderRadius: 23, alignSelf: 'flex-start', gap: 5 }}>
      <Tap
        label={n === 1 && !min ? t('Fjern', 'Remove') : t('Færre', 'Decrease')}
        disabled={disabled || n <= min}
        on={() => set(n - 1)}
        style={{ alignItems: 'center' }}
      >
        <Minus color={C.ink} size={18} />
      </Tap>
      <T b>{n}</T>
      <Tap
        label={t('Flere', 'Increase')}
        disabled={disabled || n >= max}
        on={() => set(n + 1)}
        style={{ alignItems: 'center' }}
      >
        <Plus color={C.ink} size={18} />
      </Tap>
    </Row>
  );
}
export function Empty({
  title,
  subtitle,
  on,
  action,
}: {
  title: string;
  subtitle: string;
  on: () => void;
  action: string;
}) {
  return (
    <Card style={{ paddingVertical: 26 }}>
      <T b size={22}>
        {title}
      </T>
      <T color={C.muted}>{subtitle}</T>
      <Btn title={action} on={on} />
    </Card>
  );
}
function Tabs({ tab }: { tab: string }) {
  const { t } = useApp();
  const tabs: [string, string, LucideIcon][] = tab.startsWith('/driver')
    ? [
        ['/driver', t('Opgaver', 'Tasks'), Bike],
        ['/driver-history', t('Historik', 'History'), History],
        ['/driver-shift', t('Vagt', 'Shift'), Clock],
      ]
    : [
        ['/', t('Hjem', 'Home'), Home],
        ['/search', t('Søg', 'Search'), Search],
        ['/orders', t('Ordrer', 'Orders'), ReceiptText],
        ['/account', t('Konto', 'Account'), UserRound],
      ];
  return (
    <Row style={{ backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, paddingVertical: 8, gap: 0 }}>
      {tabs.map(([path, label, Icon]) => {
        const active = path === tab,
          color = active ? C.accent : C.muted;
        return (
          <Tap
            key={path}
            style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 50 }}
            selected={active}
            on={() => {
              if (!active) go(path, undefined, true);
            }}
          >
            <Icon size={22} strokeWidth={active ? 2.6 : 1.9} color={color} />
            <T size={12} b={active} color={color}>
              {label}
            </T>
          </Tap>
        );
      })}
    </Row>
  );
}
export function Page({
  children,
  tab,
  cart = false,
  footer,
  refresh,
  toEnd = false,
}: {
  children: ReactNode;
  tab?: string;
  cart?: boolean;
  footer?: ReactNode;
  /** Pull to refresh. */
  refresh?: () => Promise<unknown>;
  /** Keeps the newest content at the bottom in view, for a conversation. */
  toEnd?: boolean;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pulling, pull] = useState(false);
  const { groups, lines, t, money } = useApp();
  const bar =
    cart && lines.length > 0 ? (
      <Tap on={() => go('/cart')} style={{ backgroundColor: C.orange, borderRadius: 16, padding: 15 }}>
        <Row>
          <ShoppingBag color="white" size={21} />
          <T b color="white" style={{ flex: 1 }}>
            {t('Se kurv', 'View cart')} ({lines.reduce((n, l) => n + l.qty, 0)})
          </T>
          <T b color="white">
            {money(sum(groups))}
          </T>
          <ArrowRight color="white" size={19} />
        </Row>
      </Tap>
    ) : (
      footer
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
      {/* Android draws edge to edge, so the keyboard covers the window there too instead of shrinking it. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        <ScrollView
          ref={scroll}
          onContentSizeChange={toEnd ? () => scroll.current?.scrollToEnd({ animated: false }) : undefined}
          onLayout={toEnd ? () => scroll.current?.scrollToEnd({ animated: false }) : undefined}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            refresh ? (
              <RefreshControl
                refreshing={pulling}
                tintColor={C.orange}
                colors={[C.orange]}
                onRefresh={() => {
                  pull(true);
                  void refresh().finally(() => pull(false));
                }}
              />
            ) : undefined
          }
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 26, gap: 16 }}
        >
          {children}
        </ScrollView>
        {bar ? (
          <View style={{ paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.paper, gap: 8 }}>
            {bar}
          </View>
        ) : null}
        {tab && <Tabs tab={tab} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
