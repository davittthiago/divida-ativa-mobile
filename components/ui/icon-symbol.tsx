// Fallback for using MaterialIcons on Android and web.
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<SymbolViewProps["name"], ComponentProps<typeof MaterialIcons>["name"]>;
type IconSymbolName = keyof typeof MAPPING;

const MAPPING = {
  "house.fill": "home",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "chevron.down": "expand-more",
  "chevron.up": "expand-less",
  "bell.fill": "notifications",
  "bell": "notifications-none",
  "doc.text.fill": "description",
  "checkmark.circle.fill": "check-circle",
  "checkmark.circle": "check-circle-outline",
  "exclamationmark.triangle.fill": "warning",
  "briefcase.fill": "work",
  "clock": "schedule",
  "clock.fill": "schedule",
  "magnifyingglass": "search",
  "plus": "add",
  "plus.circle.fill": "add-circle",
  "pencil": "edit",
  "trash": "delete",
  "trash.fill": "delete",
  "xmark": "close",
  "xmark.circle.fill": "cancel",
  "person.fill": "person",
  "person.2.fill": "group",
  "chart.bar.fill": "bar-chart",
  "list.bullet": "list",
  "arrow.right": "arrow-forward",
  "arrow.down.doc.fill": "download",
  "arrow.left": "arrow-back",
  "arrow.up.arrow.down": "swap-vert",
  "ellipsis": "more-horiz",
  "ellipsis.circle": "more-horiz",
  "filter": "filter-list",
  "square.and.arrow.up": "share",
  "phone.fill": "phone",
  "calendar": "calendar-today",
  "banknote": "attach-money",
  "building.2": "business",
  "info.circle": "info",
  "info.circle.fill": "info",
  "checkmark": "check",
  "star.fill": "star",
  "star": "star-border",
  "building.columns.fill": "account-balance",
  "arrow.clockwise": "refresh",
  "doc.on.doc": "content-copy",
  "square.and.pencil": "edit-note",
} as unknown as IconMapping;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
